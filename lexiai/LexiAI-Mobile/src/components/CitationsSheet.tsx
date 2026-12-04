import React, { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, radius } from "../theme";
import { SourceCitation } from "../types/chat";
import { PressableScale } from "./PressableScale";

const EASE_SHEET = Easing.bezier(0.32, 0.72, 0, 1);

type Props = {
  visible: boolean;
  sources: SourceCitation[];
  selectedIndex: number | null;
  onClose: () => void;
};

export function CitationsSheet({
  visible,
  sources,
  selectedIndex,
  onClose,
}: Props) {
  const insets = useSafeAreaInsets();
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const translateY = useSharedValue(480);
  const backdropOpacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      translateY.set(
        withTiming(0, {
          duration: 280,
          easing: EASE_SHEET,
          reduceMotion: ReduceMotion.System,
        })
      );
      backdropOpacity.set(
        withTiming(1, {
          duration: 220,
          reduceMotion: ReduceMotion.System,
        })
      );
    } else {
      translateY.set(480);
      backdropOpacity.set(0);
      setCopiedIndex(null);
    }
  }, [visible, translateY, backdropOpacity]);

  const dismiss = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onClose();
  };

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      if (e.translationY < 0) {
        translateY.set(e.translationY * 0.18);
      } else {
        translateY.set(e.translationY);
      }
    })
    .onEnd((e) => {
      if (e.translationY > 110 || e.velocityY > 650) {
        translateY.set(
          withTiming(
            520,
            { duration: 220, easing: EASE_SHEET, reduceMotion: ReduceMotion.System },
            () => {
              scheduleOnRN(dismiss);
            }
          )
        );
      } else {
        translateY.set(
          withSpring(0, {
            duration: 300,
            dampingRatio: 0.85,
            velocity: e.velocityY,
            reduceMotion: ReduceMotion.System,
          })
        );
      }
    });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.get() }],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.get(),
  }));

  const handleCopy = async (item: SourceCitation) => {
    const content = item.excerpt
      ? `[${item.index}] ${item.source}\n\n${item.excerpt}`
      : `[${item.index}] ${item.source}`;
    await Clipboard.setStringAsync(content);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setCopiedIndex(item.index);
    setTimeout(() => {
      setCopiedIndex((curr) => (curr === item.index ? null : curr));
    }, 1800);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <Animated.View style={[styles.backdrop, backdropStyle]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>

        <Animated.View
          style={[
            styles.sheet,
            sheetStyle,
            { paddingBottom: Math.max(insets.bottom, 16) + 8 },
          ]}
        >
          <GestureDetector gesture={pan}>
            <View style={styles.handleArea}>
              <View style={styles.handle} />
              <View style={styles.headerRow}>
                <View>
                  <Text style={styles.kicker}>RETRIEVED EVIDENCE</Text>
                  <Text style={styles.title}>
                    {sources.length} {sources.length === 1 ? "Source Passage" : "Source Passages"}
                  </Text>
                </View>
                <PressableScale
                  onPress={onClose}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  style={styles.closeBtn}
                  accessibilityLabel="Close sources"
                >
                  <Ionicons name="close" size={20} color={colors.ink} />
                </PressableScale>
              </View>
            </View>
          </GestureDetector>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {sources.map((item) => {
              const isSelected = selectedIndex === item.index;
              const isCopied = copiedIndex === item.index;
              return (
                <View
                  key={item.index}
                  style={[styles.card, isSelected && styles.cardSelected]}
                >
                  <View style={styles.cardHeader}>
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{item.index}</Text>
                    </View>
                    <Text style={styles.sourceTitle} numberOfLines={2}>
                      {item.source}
                    </Text>
                    <PressableScale
                      onPress={() => handleCopy(item)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      style={styles.copyBtn}
                      accessibilityLabel={`Copy source ${item.index}`}
                    >
                      <Ionicons
                        name={isCopied ? "checkmark" : "copy-outline"}
                        size={16}
                        color={isCopied ? colors.success : colors.inkMuted}
                      />
                    </PressableScale>
                  </View>

                  {item.excerpt ? (
                    <Text style={styles.excerpt}>{item.excerpt}</Text>
                  ) : (
                    <Text style={styles.noExcerpt}>
                      Source referenced by citation [{item.index}]. Connect this client to the updated LexiAI server to view full passage excerpts.
                    </Text>
                  )}
                </View>
              );
            })}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(25, 36, 35, 0.42)",
  },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "82%",
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  handleArea: {
    paddingTop: 10,
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  kicker: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.1,
    color: colors.goldText,
    marginBottom: 2,
  },
  title: {
    fontSize: 20,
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
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    padding: 16,
    gap: 12,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  cardSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  badge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
  },
  sourceTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
    color: colors.ink,
  },
  copyBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surfaceSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  excerpt: {
    marginTop: 10,
    fontSize: 14,
    lineHeight: 21,
    color: colors.ink,
  },
  noExcerpt: {
    marginTop: 10,
    fontSize: 13.5,
    lineHeight: 20,
    fontStyle: "italic",
    color: colors.inkMuted,
  },
});
