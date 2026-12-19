import React from 'react';
import { View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';

export default function AppIcon({ name, size = 20, color = '#0f172a' }) {
  switch (name) {
    case 'vault':
      return <MaterialCommunityIcons name="bag-personal-outline" size={size} color={color} />;
    case 'rocket':
      return <MaterialCommunityIcons name="rocket-launch-outline" size={size} color={color} />;
    case 'flame':
      return <MaterialCommunityIcons name="fire" size={size} color={color} />;
    case 'coin':
      return (
        <View
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 1.5,
            borderColor: color,
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <Feather name="dollar-sign" size={Math.round(size * 0.65)} color={color} />
        </View>
      );
    case 'bookmark':
      return <Feather name="bookmark" size={size} color={color} />;
    case 'cart':
      return <Feather name="shopping-cart" size={size} color={color} />;
    case 'zap':
      return <Feather name="zap" size={size} color={color} />;
    case 'share':
      return <Feather name="share-2" size={size} color={color} />;
    case 'atom':
      return <MaterialCommunityIcons name="atom" size={size} color={color} />;
    case 'flask':
      return <MaterialCommunityIcons name="flask-outline" size={size} color={color} />;
    case 'book':
      return <Feather name="book-open" size={size} color={color} />;
    case 'checkCircle':
      return <Feather name="check-circle" size={size} color={color} />;
    case 'check':
      return <Feather name="check" size={size} color={color} />;
    case 'xCircle':
      return <Feather name="x-circle" size={size} color={color} />;
    case 'x':
    case 'close':
      return <Feather name="x" size={size} color={color} />;
    case 'calendar':
      return <Feather name="calendar" size={size} color={color} />;
    case 'crown':
      return <MaterialCommunityIcons name="crown-outline" size={size} color={color} />;
    case 'timer':
      return <MaterialCommunityIcons name="timer-outline" size={size} color={color} />;
    case 'help':
      return <Feather name="help-circle" size={size} color={color} />;
    case 'play':
      return <Feather name="play" size={size} color={color} />;
    case 'pulse':
      return <Feather name="activity" size={size} color={color} />;
    case 'arrowRight':
      return <Feather name="arrow-right" size={size} color={color} />;
    case 'arrowLeft':
      return <Feather name="arrow-left" size={size} color={color} />;
    case 'moon':
      return <Feather name="moon" size={size} color={color} />;
    case 'sun':
      return <Feather name="sun" size={size} color={color} />;
    case 'target':
      return <Feather name="target" size={size} color={color} />;
    case 'award':
      return <Feather name="award" size={size} color={color} />;
    case 'trophy':
      return <MaterialCommunityIcons name="trophy-outline" size={size} color={color} />;
    case 'settings':
      return <Feather name="settings" size={size} color={color} />;
    case 'logout':
      return <Feather name="log-out" size={size} color={color} />;
    case 'lock':
      return <Feather name="lock" size={size} color={color} />;
    case 'unlock':
      return <Feather name="unlock" size={size} color={color} />;
    case 'compass':
      return <Feather name="compass" size={size} color={color} />;
    case 'shield':
      return <Feather name="shield" size={size} color={color} />;
    case 'lightbulb':
      return <MaterialCommunityIcons name="lightbulb-outline" size={size} color={color} />;
    case 'snowflake':
      return <MaterialCommunityIcons name="snowflake" size={size} color={color} />;
    case 'info':
      return <Feather name="info" size={size} color={color} />;
    case 'student':
      return <MaterialCommunityIcons name="school-outline" size={size} color={color} />;
    case 'teacher':
      return <Feather name="user-check" size={size} color={color} />;
    case 'math':
      return <MaterialCommunityIcons name="compass-outline" size={size} color={color} />;
    case 'barChart':
      return <Feather name="bar-chart-2" size={size} color={color} />;
    case 'chevronUp':
      return <Feather name="chevron-up" size={size} color={color} />;
    case 'chevronDown':
      return <Feather name="chevron-down" size={size} color={color} />;
    case 'rotate':
      return <Feather name="rotate-cw" size={size} color={color} />;
    case 'gift':
      return <Feather name="gift" size={size} color={color} />;
    case 'messageCircle':
      return <Feather name="message-circle" size={size} color={color} />;
    case 'send':
      return <Feather name="send" size={size} color={color} />;
    case 'globe':
      return <Feather name="globe" size={size} color={color} />;
    case 'mail':
      return <Feather name="mail" size={size} color={color} />;
    default:
      return <Feather name="star" size={size} color={color} />;
  }
}
