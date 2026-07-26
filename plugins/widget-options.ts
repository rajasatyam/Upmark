import type { WithAndroidWidgetsParams } from 'react-native-android-widget';

/** Keep provider component names so existing launcher placements survive an upgrade. */
export const widgetPluginOptions: WithAndroidWidgetsParams = {
  widgets: [
    {
      name: 'HomeScreenWidgetProvider',
      packageName: 'app.bdcoe.upmark',
      label: 'UpMark Attendance',
      description: 'Attendance ring, class totals and 75% guidance',
      minWidth: '250dp',
      minHeight: '180dp',
      targetCellWidth: 4,
      targetCellHeight: 3,
      resizeMode: 'horizontal|vertical',
      updatePeriodMillis: 1_800_000,
    },
    {
      name: 'HomeScreenWidgetAltProvider',
      packageName: 'app.bdcoe.upmark',
      label: 'UpMark Compact',
      description: 'Compact attendance overview with refresh',
      minWidth: '180dp',
      minHeight: '110dp',
      targetCellWidth: 3,
      targetCellHeight: 2,
      resizeMode: 'horizontal|vertical',
      updatePeriodMillis: 1_800_000,
    },
  ],
};
