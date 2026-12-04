import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fetchRagStatus, getDefaultServerUrl, normalizeServerUrl } from "../lib/api";
import { colors, radius } from "../theme";
import { RagStatus } from "../types/chat";
import { PressableScale } from "./PressableScale";

type Props = {
  visible: boolean;
  serverUrl: string;
  ragStatus: RagStatus | null;
  onSaveServerUrl: (url: string) => void;
  onStatusUpdated: (status: RagStatus | null) => void;
  onClose: () => void;
};

export function SettingsModal({
  visible,
  serverUrl,
  ragStatus,
  onSaveServerUrl,
  onStatusUpdated,
  onClose,
}: Props) {
  const insets = useSafeAreaInsets();
  const [draftUrl, setDraftUrl] = useState(serverUrl);
  const [testing, setTesting] = useState(false);
  const [testError, setTestError] = useState("");

  useEffect(() => {
    if (visible) {
      setDraftUrl(serverUrl);
      setTestError("");
    }
  }, [visible, serverUrl]);

  const defaultUrl = getDefaultServerUrl();

  const handleTestAndSave = async () => {
    const normalized = normalizeServerUrl(draftUrl);
    setTesting(true);
    setTestError("");
    try {
      const status = await fetchRagStatus(normalized);
      onSaveServerUrl(normalized);
      onStatusUpdated(status);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err) {
      onSaveServerUrl(normalized);
      onStatusUpdated(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setTestError(
        err instanceof Error
          ? err.message
          : "Could not reach LexAI backend. Verify the URL and ensure the FastAPI server is running."
      );
    } finally {
      setTesting(false);
    }
  };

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
            <Text style={styles.kicker}>CONNECTION</Text>
            <Text style={styles.title}>LexAI Backend</Text>
          </View>
          <PressableScale
            onPress={onClose}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={styles.closeBtn}
            accessibilityLabel="Close settings"
          >
            <Ionicons name="close" size={20} color={colors.ink} />
          </PressableScale>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.card}>
            <Text style={styles.label}>Backend Server URL</Text>
            <Text style={styles.helper}>
              Point this to your running LexAI FastAPI backend (port 8000) or deployed URL. On a physical phone, use your computer&apos;s LAN IP address.
            </Text>

            <TextInput
              value={draftUrl}
              onChangeText={setDraftUrl}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              placeholder={defaultUrl}
              placeholderTextColor={colors.inkSubtle}
              style={styles.input}
            />

            <View style={styles.buttonRow}>
              <PressableScale
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setDraftUrl(defaultUrl);
                }}
                style={styles.secondaryBtn}
              >
                <Text style={styles.secondaryBtnText}>Use Auto URL</Text>
              </PressableScale>

              <PressableScale
                onPress={handleTestAndSave}
                disabled={testing}
                style={[styles.primaryBtn, testing && styles.primaryBtnDisabled]}
              >
                {testing ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.primaryBtnText}>Save & Test</Text>
                )}
              </PressableScale>
            </View>

            {testError ? (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle-outline" size={18} color={colors.errorInk} />
                <Text style={styles.errorText}>{testError}</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>Live Workspace Status</Text>

            <View style={styles.statusRow}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: ragStatus ? colors.success : colors.errorBorder },
                ]}
              />
              <Text style={styles.statusTitle}>RAG Answer API</Text>
              <Text style={styles.statusValue}>
                {ragStatus ? "Connected" : "Offline"}
              </Text>
            </View>

            <View style={styles.statusRow}>
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor: ragStatus?.knowledgeBaseConnected
                      ? colors.success
                      : colors.gold,
                  },
                ]}
              />
              <Text style={styles.statusTitle}>Pinecone Source Library</Text>
              <Text style={styles.statusValue}>
                {ragStatus
                  ? ragStatus.knowledgeBaseConnected
                    ? "Active"
                    : "General AI mode"
                  : "Unknown"}
              </Text>
            </View>

            <View style={styles.statusRow}>
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor: ragStatus?.geminiConfigured
                      ? colors.success
                      : colors.errorBorder,
                  },
                ]}
              />
              <Text style={styles.statusTitle}>Gemini Model</Text>
              <Text style={styles.statusValue}>
                {ragStatus
                  ? ragStatus.geminiConfigured
                    ? "Configured"
                    : "Missing key"
                  : "Unknown"}
              </Text>
            </View>
          </View>

          <View style={styles.infoCard}>
            <Text style={styles.infoTitle}>How citations work</Text>
            <Text style={styles.infoText}>
              When Pinecone and the FastAPI embedding service are connected, answers cite retrieved legal passages with tappable [1], [2] badges so you can verify the exact source excerpt. Otherwise, answers are clearly labeled as General AI.
            </Text>
          </View>
        </ScrollView>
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
  body: {
    padding: 16,
    gap: 14,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 10,
  },
  label: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.ink,
  },
  helper: {
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.inkMuted,
  },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14.5,
    color: colors.ink,
  },
  buttonRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 2,
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.ink,
  },
  primaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnDisabled: {
    opacity: 0.65,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#ffffff",
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: colors.errorBg,
    borderWidth: 1,
    borderColor: colors.errorBorder,
    borderRadius: radius.sm,
    padding: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: colors.errorInk,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  statusDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  statusTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: "500",
    color: colors.ink,
  },
  statusValue: {
    fontSize: 13.5,
    fontWeight: "600",
    color: colors.inkMuted,
  },
  infoCard: {
    backgroundColor: colors.goldSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 6,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.goldText,
  },
  infoText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.ink,
  },
});
