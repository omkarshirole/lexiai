import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, radius } from "../theme";
import { SourceCitation } from "../types/chat";

type Props = {
  content: string;
  sources?: SourceCitation[];
  onPressCitation?: (citationIndex: number) => void;
};

function renderInlineSegments(
  text: string,
  sources: SourceCitation[] | undefined,
  onPressCitation: ((idx: number) => void) | undefined,
  keyPrefix: string
): React.ReactNode[] {
  // Split on inline citations [1], bold **...**, italic *...*, or inline code `...`
  const tokenRegex = /(\[\d+\]|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (!part) return null;

    const citationMatch = part.match(/^\[(\d+)\]$/);
    if (citationMatch) {
      const num = Number(citationMatch[1]);
      const hasSource = Boolean(sources?.some((s) => s.index === num));
      if (hasSource && onPressCitation) {
        return (
          <Text
            key={key}
            onPress={() => onPressCitation(num)}
            style={styles.inlineCitation}
            accessibilityRole="button"
            accessibilityLabel={`View source ${num}`}
          >
            {` [${num}] `}
          </Text>
        );
      }
      return (
        <Text key={key} style={styles.inlineCitationPlain}>
          {part}
        </Text>
      );
    }

    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <Text key={key} style={styles.bold}>
          {part.slice(2, -2)}
        </Text>
      );
    }

    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <Text key={key} style={styles.italic}>
          {part.slice(1, -1)}
        </Text>
      );
    }

    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <Text key={key} style={styles.inlineCode}>
          {part.slice(1, -1)}
        </Text>
      );
    }

    return <Text key={key}>{part}</Text>;
  });
}

export function MarkdownMessage({ content, sources, onPressCitation }: Props) {
  const lines = content.split("\n");
  const blocks: React.ReactNode[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      blocks.push(<View key={`sp-${i}`} style={styles.paragraphSpacer} />);
      continue;
    }

    if (trimmed.startsWith("### ")) {
      blocks.push(
        <Text key={`h3-${i}`} style={styles.h3}>
          {renderInlineSegments(trimmed.slice(4), sources, onPressCitation, `h3-${i}`)}
        </Text>
      );
      continue;
    }

    if (trimmed.startsWith("## ")) {
      blocks.push(
        <Text key={`h2-${i}`} style={styles.h2}>
          {renderInlineSegments(trimmed.slice(3), sources, onPressCitation, `h2-${i}`)}
        </Text>
      );
      continue;
    }

    if (trimmed.startsWith("# ")) {
      blocks.push(
        <Text key={`h1-${i}`} style={styles.h1}>
          {renderInlineSegments(trimmed.slice(2), sources, onPressCitation, `h1-${i}`)}
        </Text>
      );
      continue;
    }

    if (trimmed.startsWith("> ")) {
      blocks.push(
        <View key={`bq-${i}`} style={styles.blockquote}>
          <Text style={styles.blockquoteText}>
            {renderInlineSegments(trimmed.slice(2), sources, onPressCitation, `bq-${i}`)}
          </Text>
        </View>
      );
      continue;
    }

    const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      blocks.push(
        <View key={`ul-${i}`} style={styles.listRow}>
          <Text style={styles.listBullet}>•</Text>
          <Text style={styles.listText}>
            {renderInlineSegments(bulletMatch[1], sources, onPressCitation, `ul-${i}`)}
          </Text>
        </View>
      );
      continue;
    }

    const orderedMatch = trimmed.match(/^(\d+)\.\s+(.+)$/);
    if (orderedMatch) {
      blocks.push(
        <View key={`ol-${i}`} style={styles.listRow}>
          <Text style={styles.listNumber}>{orderedMatch[1]}.</Text>
          <Text style={styles.listText}>
            {renderInlineSegments(orderedMatch[2], sources, onPressCitation, `ol-${i}`)}
          </Text>
        </View>
      );
      continue;
    }

    blocks.push(
      <Text key={`p-${i}`} style={styles.paragraph}>
        {renderInlineSegments(line, sources, onPressCitation, `p-${i}`)}
      </Text>
    );
  }

  return (
    <View>
      <View>{blocks}</View>
      {sources && sources.length > 0 && (
        <View style={styles.sourcesSection}>
          <Text style={styles.sourcesHeading}>Sources ({sources.length})</Text>
          <View style={styles.sourcesWrap}>
            {sources.map((src) => (
              <Pressable
                key={src.index}
                onPress={() => onPressCitation?.(src.index)}
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                style={({ pressed }) => [
                  styles.sourceChip,
                  pressed && styles.sourceChipPressed,
                ]}
              >
                <View style={styles.sourceChipBadge}>
                  <Text style={styles.sourceChipIndex}>{src.index}</Text>
                </View>
                <Text style={styles.sourceChipLabel} numberOfLines={1}>
                  {src.source}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  paragraph: {
    fontSize: 15.5,
    lineHeight: 23,
    color: colors.ink,
  },
  paragraphSpacer: {
    height: 8,
  },
  h1: {
    fontSize: 19,
    lineHeight: 26,
    fontWeight: "700",
    color: colors.ink,
    marginTop: 6,
    marginBottom: 4,
  },
  h2: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "700",
    color: colors.ink,
    marginTop: 6,
    marginBottom: 4,
  },
  h3: {
    fontSize: 15.5,
    lineHeight: 22,
    fontWeight: "700",
    color: colors.primary,
    marginTop: 4,
    marginBottom: 2,
  },
  bold: {
    fontWeight: "700",
    color: colors.ink,
  },
  italic: {
    fontStyle: "italic",
  },
  inlineCode: {
    fontFamily: "monospace",
    fontSize: 13.5,
    backgroundColor: colors.surfaceSoft,
    color: colors.primary,
  },
  inlineCitation: {
    fontSize: 12.5,
    fontWeight: "700",
    color: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  inlineCitationPlain: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.inkMuted,
  },
  blockquote: {
    borderLeftWidth: 3,
    borderLeftColor: colors.gold,
    backgroundColor: colors.goldSoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.sm,
    marginVertical: 4,
  },
  blockquoteText: {
    fontSize: 14.5,
    lineHeight: 21,
    color: colors.ink,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginVertical: 2,
    paddingRight: 8,
  },
  listBullet: {
    fontSize: 15.5,
    lineHeight: 23,
    fontWeight: "700",
    color: colors.gold,
    width: 14,
  },
  listNumber: {
    fontSize: 14.5,
    lineHeight: 23,
    fontWeight: "700",
    color: colors.primary,
    minWidth: 18,
  },
  listText: {
    flex: 1,
    fontSize: 15.5,
    lineHeight: 23,
    color: colors.ink,
  },
  sourcesSection: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  sourcesHeading: {
    fontSize: 11.5,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: colors.inkMuted,
    marginBottom: 8,
  },
  sourcesWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  sourceChip: {
    flexDirection: "row",
    alignItems: "center",
    maxWidth: "100%",
    minHeight: 34,
    paddingVertical: 5,
    paddingLeft: 6,
    paddingRight: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  sourceChipPressed: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  sourceChipBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  sourceChipIndex: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "700",
  },
  sourceChipLabel: {
    fontSize: 12.5,
    fontWeight: "600",
    color: colors.ink,
    flexShrink: 1,
  },
});
