import React, { useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, radius } from "../theme";
import { ChatThread } from "../types/chat";
import { PressableScale } from "./PressableScale";

type Props = {
  visible: boolean;
  threads: ChatThread[];
  activeThreadId: string | null;
  onSelectThread: (id: string) => void;
  onNewThread: () => void;
  onDeleteThread: (id: string) => void;
  onClose: () => void;
};

function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(timestamp).toLocaleDateString();
}

export function HistoryModal({
  visible,
  threads,
  activeThreadId,
  onSelectThread,
  onNewThread,
  onDeleteThread,
  onClose,
}: Props) {
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sorted = [...threads].sort((a, b) => b.updatedAt - a.updatedAt);
    if (!q) return sorted;
    return sorted.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [threads, search]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.container,
          { paddingTop: Math.max(insets.top, 16), paddingBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.kicker}>SAVED ON DEVICE</Text>
            <Text style={styles.title}>Research History</Text>
          </View>
          <PressableScale
            onPress={onClose}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={styles.closeBtn}
            accessibilityLabel="Close history"
          >
            <Ionicons name="close" size={20} color={colors.ink} />
          </PressableScale>
        </View>

        <View style={styles.controls}>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={16} color={colors.inkMuted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search questions or citations..."
              placeholderTextColor={colors.inkSubtle}
              style={styles.searchInput}
              returnKeyType="search"
            />
            {search.length > 0 && (
              <PressableScale onPress={() => setSearch("")} style={styles.clearBtn}>
                <Ionicons name="close-circle" size={16} color={colors.inkMuted} />
              </PressableScale>
            )}
          </View>

          <PressableScale
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              onNewThread();
              onClose();
            }}
            style={styles.newChatBtn}
          >
            <Ionicons name="add" size={18} color="#ffffff" />
            <Text style={styles.newChatText}>New Research</Text>
          </PressableScale>
        </View>

        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="document-text-outline" size={32} color={colors.inkMuted} />
              <Text style={styles.emptyTitle}>
                {search ? "No matching conversations" : "No saved research yet"}
              </Text>
              <Text style={styles.emptySubtitle}>
                {search
                  ? "Try a different legal term or clear the filter."
                  : "Your legal questions and source-backed answers are stored locally on this device."}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isActive = item.id === activeThreadId;
            const lastAssistant = [...item.messages]
              .reverse()
              .find((m) => m.role === "assistant");
            const sourceCount = lastAssistant?.sources?.length ?? 0;

            return (
              <View style={[styles.threadRow, isActive && styles.threadRowActive]}>
                <PressableScale
                  style={styles.threadMain}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onSelectThread(item.id);
                    onClose();
                  }}
                >
                  <Text style={styles.threadTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <View style={styles.threadMeta}>
                    <Text style={styles.threadMetaText}>
                      {item.messages.length}{" "}
                      {item.messages.length === 1 ? "message" : "messages"}
                    </Text>
                    <Text style={styles.dot}>·</Text>
                    <Text style={styles.threadMetaText}>
                      {formatRelativeTime(item.updatedAt)}
                    </Text>
                    {sourceCount > 0 && (
                      <>
                        <Text style={styles.dot}>·</Text>
                        <Text style={styles.threadSources}>
                          {sourceCount} {sourceCount === 1 ? "source" : "sources"}
                        </Text>
                      </>
                    )}
                  </View>
                </PressableScale>

                <PressableScale
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                    onDeleteThread(item.id);
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={styles.deleteBtn}
                  accessibilityLabel={`Delete ${item.title}`}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.errorInk} />
                </PressableScale>
              </View>
            );
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  kicker: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.1,
    color: colors.goldText,
    marginBottom: 2,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.ink,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  controls: {
    padding: 16,
    gap: 10,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    minHeight: 44,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: colors.ink,
    paddingVertical: 8,
  },
  clearBtn: {
    padding: 4,
  },
  newChatBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    minHeight: 46,
    gap: 6,
  },
  newChatText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "600",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 10,
  },
  threadRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingLeft: 14,
    paddingRight: 8,
    paddingVertical: 12,
  },
  threadRowActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  threadMain: {
    flex: 1,
    paddingRight: 8,
  },
  threadTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.ink,
    lineHeight: 20,
  },
  threadMeta: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    marginTop: 6,
  },
  threadMetaText: {
    fontSize: 12.5,
    color: colors.inkMuted,
  },
  dot: {
    color: colors.borderStrong,
  },
  threadSources: {
    fontSize: 12.5,
    fontWeight: "600",
    color: colors.primary,
  },
  deleteBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyBox: {
    alignItems: "center",
    paddingTop: 56,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    marginTop: 12,
    fontSize: 16,
    fontWeight: "700",
    color: colors.ink,
  },
  emptySubtitle: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    color: colors.inkMuted,
  },
});
