import React from "react";
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

type PressableScaleProps = Omit<PressableProps, "style" | "children"> & {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
};

export function PressableScale({
  children,
  style,
  scaleTo = 0.97,
  disabled,
  onPressIn,
  onPressOut,
  ...rest
}: PressableScaleProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  return (
    <Pressable
      disabled={disabled}
      pressRetentionOffset={{ top: 12, left: 12, right: 12, bottom: 12 }}
      onPressIn={(event) => {
        if (!disabled) {
          scale.set(
            withTiming(scaleTo, {
              duration: 110,
              easing: EASE_OUT,
              reduceMotion: ReduceMotion.System,
            })
          );
        }
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        scale.set(
          withTiming(1, {
            duration: 140,
            easing: EASE_OUT,
            reduceMotion: ReduceMotion.System,
          })
        );
        onPressOut?.(event);
      }}
      {...rest}
    >
      <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>
    </Pressable>
  );
}
