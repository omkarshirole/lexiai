import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Linking } from "react-native";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { CitationsSheet } from "./src/components/CitationsSheet";
import { HistoryModal } from "./src/components/HistoryModal";
import { MarkdownMessage } from "./src/components/MarkdownMessage";
import { PressableScale } from "./src/components/PressableScale";
import { SettingsModal } from "./src/components/SettingsModal";
import {
  fetchRagStatus,
  getDefaultServerUrl,
  streamRagAnswer,
} from "./src/lib/api";
import {
  loadActiveThreadId,
  loadServerUrl,
  loadThreads,
  saveActiveThreadId,
  saveServerUrl,
  saveThreads,
} from "./src/lib/storage";
import { colors, radius } from "./src/theme";
import { ChatMessage, ChatThread, RagStatus, SourceCitation } from "./src/types/chat";

const STARTER_QUESTIONS = [
  "What makes a contract enforceable in India?",
  "What should I check in a rental agreement?",
  "What does a termination clause mean?",
];

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function makeThreadTitle(query: string): string {
  const clean = query.replace(/\s+/g, " ").trim();
  return clean.length > 64 ? `${clean.slice(0, 61)}...` : clean;
}

/**
 * Opens a URL in the system's default web browser.
 * Works on both mobile and web platforms.
 */
function openInBrowser(url: string): void {
  const normalizedUrl = url.startsWith("http://") || url.startsWith("https://")
    ? url
    : `http://${url}`;
  Linking.openURL(normalizedUrl).catch(() => {});
}

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <LexAIMain />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function LexAIMain() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1040;
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [serverUrl, setServerUrl] = useState<string>(getDefaultServerUrl());
  const [ragStatus, setRagStatus] = useState<RagStatus | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [draftAnswer, setDraftAnswer] = useState("");
  const [draftSources, setDraftSources] = useState<SourceCitation[]>([]);
  const [draftGrounded, setDraftGrounded] = useState(false);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [citationSheet, setCitationSheet] = useState<{
    visible: boolean;
    sources: SourceCitation[];
    selectedIndex: number | null;
  }>({ visible: false, sources: [], selectedIndex: null });

  // Hydrate threads, active thread, and server URL
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [storedThreads, storedActiveId, storedUrl] = await Promise.all([
        loadThreads(),
        loadActiveThreadId(),
        loadServerUrl(),
      ]);
      if (!mounted) return;
      const resolvedUrl = storedUrl || getDefaultServerUrl();
      setThreads(storedThreads);
      setActiveThreadId(
        storedActiveId && storedThreads.some((t) => t.id === storedActiveId)
          ? storedActiveId
          : null
      );
      setServerUrl(resolvedUrl);
      setHydrated(true);

      fetchRagStatus(resolvedUrl)
        .then((status) => {
          if (mounted) setRagStatus(status);
        })
        .catch(() => {
          if (mounted) setRagStatus(null);
        });
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) ?? null,
    [threads, activeThreadId]
  );
  const messages = activeThread?.messages ?? [];

  useEffect(() => {
    if (!hydrated) return;
    saveThreads(threads);
  }, [threads, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveActiveThreadId(activeThreadId);
  }, [activeThreadId, hydrated]);

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      listRef.current?.scrollToEnd({ animated: true });
    });
  }, []);

  useEffect(() => {
    if (messages.length > 0 || draftAnswer || error) {
      scrollToBottom();
    }
  }, [messages.length, draftAnswer, error, scrollToBottom]);

  const startNewThread = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
    setDraftAnswer("");
    setDraftSources([]);
    setDraftGrounded(false);
    setError("");
    setActiveThreadId(null);
  }, []);

  const handleDeleteThread = useCallback(
    (id: string) => {
      setThreads((prev) => prev.filter((t) => t.id !== id));
      if (activeThreadId === id) {
        setActiveThreadId(null);
        setError("");
      }
    },
    [activeThreadId]
  );

  const handleSaveServerUrl = useCallback((url: string) => {
    setServerUrl(url);
    saveServerUrl(url);
  }, []);

  const submitQuestion = useCallback(
    (rawQuery: string) => {
      const query = rawQuery.trim();
      if (!query || busy) return;

      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

      const userMessage: ChatMessage = {
        id: createId("user"),
        role: "user",
        content: query,
        createdAt: Date.now(),
      };

      let targetThreadId = activeThreadId;
      const priorMessages = activeThread?.messages ?? [];

      if (!targetThreadId) {
        targetThreadId = createId("thread");
        const newThread: ChatThread = {
          id: targetThreadId,
          title: makeThreadTitle(query),
          updatedAt: Date.now(),
          messages: [userMessage],
        };
        setThreads((prev) => [newThread, ...prev]);
        setActiveThreadId(targetThreadId);
      } else {
        setThreads((prev) =>
          prev.map((t) =>
            t.id === targetThreadId
              ? {
                  ...t,
                  updatedAt: Date.now(),
                  messages: [...t.messages, userMessage],
                }
              : t
          )
        );
      }

      setQuestion("");
      setError("");
      setDraftAnswer("");
      setDraftSources([]);
      setDraftGrounded(false);
      setBusy(true);

      const controller = new AbortController();
      abortRef.current = controller;
      const finalizedThreadId = targetThreadId;

      streamRagAnswer({
        baseUrl: serverUrl,
        query,
        history: priorMessages.slice(-6),
        signal: controller.signal,
        onSources: (sources, grounded) => {
          setDraftSources(sources);
          setDraftGrounded(grounded);
        },
        onChunk: (accumulated) => {
          setDraftAnswer(accumulated);
        },
        onComplete: ({ content, sources, grounded }) => {
          const assistantMessage: ChatMessage = {
            id: createId("assistant"),
            role: "assistant",
            content,
            createdAt: Date.now(),
            sources,
            grounded,
          };
          setThreads((prev) =>
            prev.map((t) =>
              t.id === finalizedThreadId
                ? {
                    ...t,
                    updatedAt: Date.now(),
                    messages: [...t.messages, assistantMessage],
                  }
                : t
            )
          );
          setDraftAnswer("");
          setDraftSources([]);
          setDraftGrounded(false);
          setBusy(false);
          abortRef.current = null;
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
            () => {}
          );
        },
        onError: (errMsg) => {
          setDraftAnswer("");
          setDraftSources([]);
          setDraftGrounded(false);
          setError(errMsg);
          setBusy(false);
          abortRef.current = null;
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
            () => {}
          );
        },
      });
    },
    [activeThread, activeThreadId, busy, serverUrl]
  );

  const handleStopStreaming = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (draftAnswer.trim() && activeThreadId) {
      const partialMessage: ChatMessage = {
        id: createId("assistant"),
        role: "assistant",
        content: draftAnswer.trim(),
        createdAt: Date.now(),
        sources: draftSources,
        grounded: draftGrounded,
      };
      setThreads((prev) =>
        prev.map((t) =>
          t.id === activeThreadId
            ? {
                ...t,
                updatedAt: Date.now(),
                messages: [...t.messages, partialMessage],
              }
            : t
        )
      );
    }
    setDraftAnswer("");
    setDraftSources([]);
    setDraftGrounded(false);
    setBusy(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  }, [activeThreadId, draftAnswer, draftGrounded, draftSources]);

  const handleSelectThread = useCallback(
    (id: string) => {
      if (busy) handleStopStreaming();
      setActiveThreadId(id);
      setError("");
    },
    [busy, handleStopStreaming]
  );

  const handleCopyMessage = useCallback(async (msg: ChatMessage) => {
    await Clipboard.setStringAsync(msg.content);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setCopiedId(msg.id);
    setTimeout(() => {
      setCopiedId((curr) => (curr === msg.id ? null : curr));
    }, 1800);
  }, []);

  const openCitation = useCallback(
    (sources: SourceCitation[] | undefined, index: number) => {
      if (!sources || sources.length === 0) return;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      setCitationSheet({
        visible: true,
        sources,
        selectedIndex: index,
      });
    },
    []
  );

  const renderMessage = useCallback(
    ({ item }: { item: ChatMessage }) => {
      if (item.role === "user") {
        return (
          <View style={styles.userRow}>
            <View style={styles.userBubble}>
              <Text style={styles.roleLabel}>YOU</Text>
              <Text style={styles.userText}>{item.content}</Text>
            </View>
          </View>
        );
      }

      const isCopied = copiedId === item.id;
      const sourceCount = item.sources?.length ?? 0;

      return (
        <View style={styles.assistantCard}>
          <View style={styles.assistantHeader}>
            <View style={styles.assistantBadgeRow}>
              <Text style={styles.roleLabel}>LEXAI</Text>
              <View
                style={[
                  styles.basisPill,
                  item.grounded ? styles.basisPillGrounded : styles.basisPillGeneral,
                ]}
              >
                <View
                  style={[
                    styles.basisDot,
                    {
                      backgroundColor: item.grounded ? colors.success : colors.gold,
                    },
                  ]}
                />
                <Text
                  style={[
                    styles.basisText,
                    {
                      color: item.grounded ? colors.primary : colors.goldText,
                    },
                  ]}
                >
                  {item.grounded
                    ? `${sourceCount} ${sourceCount === 1 ? "Source" : "Sources"}`
                    : "General AI"}
                </Text>
              </View>
            </View>

            <View style={styles.cardActions}>
              {sourceCount > 0 && (
                <PressableScale
                  onPress={() => openCitation(item.sources, item.sources![0].index)}
                  hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                  style={styles.iconActionBtn}
                  accessibilityLabel="Inspect cited sources"
                >
                  <Ionicons name="book-outline" size={16} color={colors.primary} />
                </PressableScale>
              )}
              <PressableScale
                onPress={() => handleCopyMessage(item)}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                style={styles.iconActionBtn}
                accessibilityLabel="Copy answer"
              >
                <Ionicons
                  name={isCopied ? "checkmark" : "copy-outline"}
                  size={16}
                  color={isCopied ? colors.success : colors.inkMuted}
                />
              </PressableScale>
            </View>
          </View>

          <MarkdownMessage
            content={item.content}
            sources={item.sources}
            onPressCitation={(idx) => openCitation(item.sources, idx)}
          />
        </View>
      );
    },
    [copiedId, handleCopyMessage, openCitation]
  );

  const renderFooter = () => {
    if (!busy && !error) return <View style={styles.listFooterSpacer} />;

    return (
      <View style={styles.footerStack}>
        {busy && (
          <View style={styles.assistantCard}>
            <View style={styles.assistantHeader}>
              <View style={styles.assistantBadgeRow}>
                <Text style={styles.roleLabel}>LEXAI</Text>
                <View style={styles.streamingBadge}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={styles.streamingLabel}>
                    {draftSources.length > 0
                      ? `Writing from ${draftSources.length} sources...`
                      : draftAnswer
                        ? "Writing answer..."
                        : "Searching legal sources..."}
                  </Text>
                </View>
              </View>
            </View>

            {draftAnswer ? (
              <MarkdownMessage
                content={draftAnswer}
                sources={draftSources}
                onPressCitation={(idx) => openCitation(draftSources, idx)}
              />
            ) : (
              <Text style={styles.searchingHint}>
                Checking connected knowledge base and preparing citations...
              </Text>
            )}
          </View>
        )}

        {error ? (
          <View style={styles.errorCard}>
            <View style={styles.errorHeader}>
              <Ionicons name="warning-outline" size={18} color={colors.errorInk} />
              <Text style={styles.errorTitle}>Unable to complete request</Text>
            </View>
            <Text style={styles.errorMessage}>{error}</Text>
            <View style={styles.errorActions}>
              <PressableScale
                onPress={() => {
                  const lastUser = [...messages]
                    .reverse()
                    .find((m) => m.role === "user");
                  if (lastUser) {
                    setQuestion(lastUser.content);
                  }
                  setError("");
                }}
                style={styles.errorBtn}
              >
                <Text style={styles.errorBtnText}>Edit last question</Text>
              </PressableScale>

              <PressableScale
                onPress={() => setSettingsOpen(true)}
                style={styles.errorSecondaryBtn}
              >
                <Text style={styles.errorSecondaryText}>Server settings</Text>
              </PressableScale>
            </View>
          </View>
        ) : null}

        <View style={styles.listFooterSpacer} />
      </View>
    );
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Editorial Top Bar */}
      <View style={styles.header}>
        <View style={styles.brandGroup}>
          <Text style={styles.brandTitle}>LexAI</Text>
          <PressableScale
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setSettingsOpen(true);
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.statusChip}
            accessibilityLabel="Configure backend connection"
          >
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor: ragStatus
                    ? ragStatus.knowledgeBaseConnected
                      ? colors.success
                      : colors.gold
                    : colors.errorBorder,
                },
              ]}
            />
            <Text style={styles.statusChipText}>
              {ragStatus
                ? ragStatus.knowledgeBaseConnected
                  ? "RAG Ready"
                  : "General AI"
                : "Offline"}
            </Text>
          </PressableScale>
        </View>

        <View style={styles.headerActions}>
          <PressableScale
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setHistoryOpen(true);
            }}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            style={styles.headerIconBtn}
            accessibilityLabel="Open research history"
          >
            <Ionicons name="time-outline" size={21} color={colors.ink} />
            {threads.length > 0 && (
              <View style={styles.countBadge}>
                <Text style={styles.countBadgeText}>
                  {threads.length > 9 ? "9+" : threads.length}
                </Text>
              </View>
            )}
          </PressableScale>

          <PressableScale
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              openInBrowser(serverUrl);
            }}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            style={styles.headerIconBtn}
            accessibilityLabel="Open backend in browser"
          >
            <Ionicons name="open-outline" size={21} color={colors.ink} />
          </PressableScale>

          <PressableScale
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              startNewThread();
            }}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            style={styles.headerIconBtn}
            accessibilityLabel="Start new legal research"
          >
            <Ionicons name="create-outline" size={21} color={colors.ink} />
          </PressableScale>
        </View>
      </View>

      <View style={[styles.body, isDesktop && styles.desktopBody]}>
        {isDesktop && (
          <View style={styles.desktopSidebar}>
            <PressableScale
              onPress={startNewThread}
              style={styles.sidebarNewButton}
              accessibilityRole="button"
            >
              <Ionicons name="add" size={18} color="#ffffff" />
              <Text style={styles.sidebarNewText}>New research</Text>
            </PressableScale>
            <Text style={styles.sidebarLabel}>RECENT RESEARCH</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {threads.length === 0 ? (
                <Text style={styles.sidebarEmpty}>Your research will appear here.</Text>
              ) : (
                threads.slice(0, 12).map((thread) => (
                  <PressableScale
                    key={thread.id}
                    onPress={() => handleSelectThread(thread.id)}
                    style={[
                      styles.sidebarThread,
                      thread.id === activeThreadId && styles.sidebarThreadActive,
                    ]}
                    accessibilityLabel={`Open research: ${thread.title}`}
                    accessibilityRole="button"
                  >
                    <Text numberOfLines={2} style={styles.sidebarThreadText}>
                      {thread.title}
                    </Text>
                  </PressableScale>
                ))
              )}
            </ScrollView>
            <PressableScale
              onPress={() => setSettingsOpen(true)}
              style={styles.sidebarConnection}
              accessibilityRole="button"
              accessibilityLabel="Open backend connection settings"
            >
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor: ragStatus?.knowledgeBaseConnected
                      ? colors.success
                      : ragStatus
                        ? colors.gold
                        : colors.errorBorder,
                  },
                ]}
              />
              <View style={styles.sidebarConnectionCopy}>
                <Text style={styles.sidebarConnectionTitle}>Connection</Text>
                <Text style={styles.sidebarConnectionStatus}>
                  {ragStatus
                    ? ragStatus.knowledgeBaseConnected
                      ? "Sources connected"
                      : "General AI mode"
                    : "Backend offline"}
                </Text>
              </View>
              <Ionicons name="settings-outline" size={17} color={colors.inkMuted} />
            </PressableScale>
          </View>
        )}
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={0}
        >
          {messages.length === 0 && !busy ? (
          <ScrollView
            contentContainerStyle={styles.emptyContainer}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.heroBlock}>
              <Text style={styles.heroKicker}>LEGAL RESEARCH ASSISTANT</Text>
              <Text style={styles.heroHeadline}>
                Ask the question.{"\n"}
                <Text style={styles.heroHeadlineAccent}>Know the basis.</Text>
              </Text>
              <Text style={styles.heroSubtitle}>
                Ask in plain words. LexAI retrieves matching legal passages and cites every source with tappable excerpts.
              </Text>
            </View>

            <View style={styles.promptsSection}>
              <Text style={styles.promptsLabel}>QUESTIONS TO TRY</Text>
              <View style={styles.promptsList}>
                {STARTER_QUESTIONS.map((q, index) => (
                  <PressableScale
                    key={q}
                    onPress={() => submitQuestion(q)}
                    style={styles.promptCard}
                  >
                    <Text style={styles.promptIndex}>0{index + 1}</Text>
                    <Text style={styles.promptText}>{q}</Text>
                    <Ionicons
                      name="arrow-up-outline"
                      size={17}
                      color={colors.goldText}
                      style={{ transform: [{ rotate: "45deg" }] }}
                    />
                  </PressableScale>
                ))}
              </View>
            </View>
          </ScrollView>
          ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={renderMessage}
            contentContainerStyle={styles.chatList}
            ListFooterComponent={renderFooter}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          />
          )}

        {/* Composer */}
        <View
          style={[
            styles.composerOuter,
            { paddingBottom: Math.max(insets.bottom, 12) },
          ]}
        >
          <View style={styles.composerInner}>
            <View style={styles.composerBox}>
            <TextInput
              value={question}
              onChangeText={setQuestion}
              placeholder="Ask a legal research question..."
              placeholderTextColor={colors.inkSubtle}
              multiline
              maxLength={4000}
              style={styles.input}
              textAlignVertical="top"
              editable={!busy}
            />
            {busy ? (
              <PressableScale
                onPress={handleStopStreaming}
                style={[styles.sendBtn, styles.stopBtn]}
                accessibilityLabel="Stop generating answer"
              >
                <Ionicons name="stop" size={18} color="#ffffff" />
              </PressableScale>
            ) : (
              <PressableScale
                onPress={() => submitQuestion(question)}
                disabled={!question.trim()}
                style={[
                  styles.sendBtn,
                  !question.trim() && styles.sendBtnDisabled,
                ]}
                accessibilityLabel="Send question"
              >
                <Ionicons name="arrow-up" size={20} color="#ffffff" />
              </PressableScale>
            )}
            </View>
            <Text style={styles.disclaimer}>
              Verify primary legal sources before making legal decisions.
            </Text>
          </View>
        </View>
        </KeyboardAvoidingView>
      </View>

      <CitationsSheet
        visible={citationSheet.visible}
        sources={citationSheet.sources}
        selectedIndex={citationSheet.selectedIndex}
        onClose={() =>
          setCitationSheet((prev) => ({ ...prev, visible: false }))
        }
      />

      <HistoryModal
        visible={historyOpen}
        threads={threads}
        activeThreadId={activeThreadId}
        onSelectThread={handleSelectThread}
        onNewThread={startNewThread}
        onDeleteThread={handleDeleteThread}
        onClose={() => setHistoryOpen(false)}
      />

      <SettingsModal
        visible={settingsOpen}
        serverUrl={serverUrl}
        ragStatus={ragStatus}
        onSaveServerUrl={handleSaveServerUrl}
        onStatusUpdated={setRagStatus}
        onClose={() => setSettingsOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  flex: {
    flex: 1,
  },
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
    overflow: "hidden",
  },
  body: {
    flex: 1,
    flexDirection: "row",
  },
  desktopBody: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 18,
  },
  desktopSidebar: {
    width: 252,
    flexShrink: 0,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 14,
  },
  sidebarNewButton: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: radius.sm,
    backgroundColor: colors.primary,
    marginBottom: 20,
  },
  sidebarNewText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
  sidebarLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
    color: colors.inkMuted,
    marginBottom: 8,
    marginHorizontal: 4,
  },
  sidebarEmpty: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.inkMuted,
    padding: 4,
  },
  sidebarThread: {
    paddingHorizontal: 9,
    paddingVertical: 10,
    borderRadius: radius.sm,
    marginBottom: 3,
  },
  sidebarThreadActive: {
    backgroundColor: colors.primarySoft,
  },
  sidebarThreadText: {
    color: colors.ink,
    fontSize: 13,
    lineHeight: 18,
  },
  sidebarConnection: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 12,
    marginTop: 8,
  },
  sidebarConnectionCopy: {
    flex: 1,
    gap: 2,
  },
  sidebarConnectionTitle: {
    color: colors.ink,
    fontSize: 12.5,
    fontWeight: "700",
  },
  sidebarConnectionStatus: {
    color: colors.inkMuted,
    fontSize: 11.5,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.bg,
  },
  brandGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.8,
    color: colors.primary,
  },
  statusChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.inkMuted,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerIconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  countBadge: {
    position: "absolute",
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  countBadgeText: {
    color: "#ffffff",
    fontSize: 10,
    fontWeight: "700",
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: "space-between",
    width: "100%",
    maxWidth: 880,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 20,
  },
  heroBlock: {
    marginTop: 8,
  },
  heroKicker: {
    fontSize: 11.5,
    fontWeight: "700",
    letterSpacing: 1.2,
    color: colors.goldText,
    marginBottom: 10,
  },
  heroHeadline: {
    fontSize: 36,
    lineHeight: 42,
    fontWeight: "700",
    letterSpacing: -1,
    color: colors.ink,
  },
  heroHeadlineAccent: {
    color: colors.gold,
  },
  heroSubtitle: {
    marginTop: 14,
    fontSize: 16,
    lineHeight: 24,
    color: colors.inkMuted,
  },
  promptsSection: {
    marginTop: 28,
  },
  promptsLabel: {
    fontSize: 11.5,
    fontWeight: "700",
    letterSpacing: 1.1,
    color: colors.inkMuted,
    marginBottom: 10,
  },
  promptsList: {
    gap: 10,
  },
  promptCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 15,
  },
  promptIndex: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.goldText,
    fontVariant: ["tabular-nums"],
  },
  promptText: {
    flex: 1,
    fontSize: 14.5,
    lineHeight: 20,
    fontWeight: "600",
    color: colors.ink,
  },
  chatList: {
    width: "100%",
    maxWidth: 880,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 14,
  },
  userRow: {
    alignItems: "flex-end",
  },
  userBubble: {
    maxWidth: "86%",
    backgroundColor: colors.userBubble,
    borderRadius: radius.lg,
    borderBottomRightRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  roleLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.1,
    color: colors.primary,
    marginBottom: 4,
  },
  userText: {
    fontSize: 15.5,
    lineHeight: 22,
    color: colors.ink,
  },
  assistantCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  assistantHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  assistantBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 1,
  },
  basisPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  basisPillGrounded: {
    backgroundColor: colors.primarySoft,
  },
  basisPillGeneral: {
    backgroundColor: colors.goldSoft,
  },
  basisDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  basisText: {
    fontSize: 11.5,
    fontWeight: "700",
  },
  cardActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  iconActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surfaceSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  streamingBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  streamingLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.inkMuted,
  },
  searchingHint: {
    fontSize: 14.5,
    lineHeight: 21,
    color: colors.inkMuted,
    fontStyle: "italic",
  },
  footerStack: {
    gap: 12,
    marginTop: 14,
  },
  listFooterSpacer: {
    height: 16,
  },
  errorCard: {
    backgroundColor: colors.errorBg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.errorBorder,
    padding: 14,
    gap: 8,
  },
  errorHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  errorTitle: {
    fontSize: 14.5,
    fontWeight: "700",
    color: colors.errorInk,
  },
  errorMessage: {
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.errorInk,
  },
  errorActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  errorBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.sm,
    backgroundColor: colors.primary,
  },
  errorBtnText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#ffffff",
  },
  errorSecondaryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.errorBorder,
    backgroundColor: colors.surface,
  },
  errorSecondaryText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.errorInk,
  },
  composerOuter: {
    backgroundColor: colors.bg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  composerInner: {
    width: "100%",
    maxWidth: 880,
    alignSelf: "center",
  },
  composerBox: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.lg,
    paddingLeft: 14,
    paddingRight: 8,
    paddingVertical: 8,
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    fontSize: 15.5,
    lineHeight: 22,
    color: colors.ink,
    paddingTop: Platform.OS === "ios" ? 8 : 6,
    paddingBottom: Platform.OS === "ios" ? 8 : 6,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: {
    opacity: 0.4,
  },
  stopBtn: {
    backgroundColor: colors.errorInk,
  },
  disclaimer: {
    marginTop: 6,
    textAlign: "center",
    fontSize: 11.5,
    color: colors.inkMuted,
  },
});
