import { Alert } from 'react-native';

/**
 * Small Alert-based moderation menus shared across the feed, activity detail
 * and athletes list. The reason picker is a separate modal (ReportSheet) because
 * Android's Alert only shows three buttons — not enough for a reason list.
 */

/** Confirm blocking an athlete before calling `onConfirm`. */
export function confirmBlock(name: string, onConfirm: () => void): void {
  Alert.alert(
    `Block ${name}?`,
    `You won't see ${name}'s activities or comments, and they won't see yours. You can unblock later.`,
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Block', style: 'destructive', onPress: onConfirm },
    ]
  );
}

/** The overflow menu on a piece of another athlete's content: Report / Block. */
export function contentActionMenu(opts: {
  name: string;
  onReport: () => void;
  onBlock: () => void;
}): void {
  Alert.alert(opts.name, undefined, [
    { text: 'Report', onPress: opts.onReport },
    { text: `Block ${opts.name}`, style: 'destructive', onPress: opts.onBlock },
    { text: 'Cancel', style: 'cancel' },
  ]);
}
