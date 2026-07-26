'use no memo';

import { FlexWidget, OverlapWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import type { WidgetInfo, WidgetRepresentation } from 'react-native-android-widget';
import { calculateAttendance } from '@/features/attendance/calculations';
import { progressRingSvg, snapshotStatusText, WIDGET_NAMES } from './snapshot';
import type { WidgetSnapshot } from './snapshot';

interface Props {
  snapshot: WidgetSnapshot;
  info: WidgetInfo;
  dark: boolean;
}

/** Android RemoteViews primitives; this is not a mounted React Native component. */
export function AttendanceWidget({ snapshot, info, dark }: Props) {
  const compact = info.widgetName === WIDGET_NAMES.compact || info.height < 155 || info.width < 240;
  const foreground = dark ? '#F1F5FC' : '#162133';
  const muted = dark ? '#A4B0C5' : '#58677C';
  const accent = dark ? '#5DD9B2' : '#167956';
  const ringSize = Math.max(42, Math.min(compact ? 68 : 96, info.height - (compact ? 68 : 76)));
  const available = snapshot.updatedAt !== null && snapshot.accountId !== null;
  const advice = calculateAttendance(snapshot.present, snapshot.total);
  const percentage =
    available && advice.percentage !== null ? `${advice.percentage.toFixed(1)}%` : '—';
  const guidance = !available
    ? 'Open UpMark to get started'
    : snapshot.total === 0
      ? 'No classes recorded yet'
      : advice.mustAttend > 0
        ? `Attend ${advice.mustAttend} to reach 75%`
        : `Can miss ${advice.canMiss} · 75% target`;

  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={`UpMark attendance. ${percentage}. ${guidance}. ${snapshotStatusText(snapshot)}`}
      style={{
        width: 'match_parent',
        height: 'match_parent',
        padding: compact ? 10 : 14,
        backgroundColor: dark ? '#121B2B' : '#F8FAFF',
        borderRadius: 22,
        borderWidth: 1,
        borderColor: dark ? '#2B3547' : '#DCE4EF',
        justifyContent: 'space-between',
      }}
    >
      <FlexWidget
        style={{
          flexDirection: 'row',
          width: 'match_parent',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <TextWidget
          text="UPMARK"
          style={{
            fontSize: compact ? 10 : 12,
            fontWeight: 'bold',
            letterSpacing: 1.8,
            color: muted,
          }}
        />
        <TextWidget
          text="↻"
          clickAction="REFRESH"
          accessibilityLabel="Refresh attendance"
          style={{
            fontSize: 23,
            color: accent,
            width: 32,
            height: compact ? 24 : 30,
            textAlign: 'center',
          }}
        />
      </FlexWidget>
      <FlexWidget
        style={{
          flexDirection: 'row',
          width: 'match_parent',
          alignItems: 'center',
          flexGap: compact ? 8 : 14,
        }}
      >
        <OverlapWidget style={{ width: ringSize, height: ringSize }}>
          <SvgWidget
            svg={progressRingSvg(snapshot.present, snapshot.total, dark)}
            style={{ width: ringSize, height: ringSize }}
          />
          <FlexWidget
            style={{
              width: ringSize,
              height: ringSize,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <TextWidget
              text={percentage}
              maxLines={1}
              style={{
                color: foreground,
                fontSize: compact ? 14 : 21,
                fontWeight: 'bold',
                adjustsFontSizeToFit: true,
              }}
            />
          </FlexWidget>
        </OverlapWidget>
        <FlexWidget style={{ flex: 1, flexGap: compact ? 3 : 8 }}>
          <TextWidget
            text={
              available
                ? `${snapshot.present} present · ${snapshot.total - snapshot.present} absent`
                : 'Attendance overview'
            }
            maxLines={2}
            style={{ color: foreground, fontSize: compact ? 11 : 14, fontWeight: 'bold' }}
          />
          <TextWidget
            text={available ? `${snapshot.total} total classes` : 'Latest semester'}
            maxLines={1}
            style={{ color: muted, fontSize: compact ? 10 : 12 }}
          />
          {!compact ? (
            <TextWidget text={guidance} maxLines={2} style={{ color: accent, fontSize: 12 }} />
          ) : null}
        </FlexWidget>
      </FlexWidget>
      {compact ? (
        <TextWidget
          text={guidance}
          maxLines={1}
          truncate="END"
          style={{ color: accent, fontSize: 10 }}
        />
      ) : null}
      <TextWidget
        text={snapshotStatusText(snapshot)}
        maxLines={1}
        truncate="END"
        style={{ color: muted, fontSize: compact ? 8 : 10 }}
      />
    </FlexWidget>
  );
}

export function widgetRepresentation(
  snapshot: WidgetSnapshot,
  info: WidgetInfo,
): WidgetRepresentation {
  return {
    light: <AttendanceWidget snapshot={snapshot} info={info} dark={false} />,
    dark: <AttendanceWidget snapshot={snapshot} info={info} dark />,
  };
}
