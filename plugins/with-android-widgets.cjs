/*
 * Local Expo adapter for react-native-android-widget 0.26.0 (MIT).
 * Upstream app.plugin.js joins "android/app" onto a root already ending in "android".
 * Keep native behavior and provider identities, but generate under platformProjectRoot/app.
 * The implementation deliberately supports only the widget options used by UpMark.
 */
const { withAndroidManifest, withDangerousMod, AndroidConfig } = require('expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');

const xml = (value) =>
  String(value).replace(
    /[<>&"']/g,
    (character) =>
      ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[character],
  );

module.exports = function withAndroidWidgets(config, options) {
  const appPackage = config.android?.package;
  if (!appPackage || !options?.widgets?.length)
    throw new Error('UpMark widgets require an Android package and widget definitions.');
  const widgets = options.widgets;
  for (const widget of widgets) {
    const packageName = widget.packageName ?? `${appPackage}.widget`;
    if (
      !/^[A-Za-z_$][\w$]*$/.test(widget.name) ||
      !/^[A-Za-z_]\w*(\.[A-Za-z_]\w*)+$/.test(packageName)
    )
      throw new Error('Invalid Android widget provider identity.');
    if (packageName !== appPackage && !packageName.startsWith(`${appPackage}.`))
      throw new Error('Widget providers must belong to the application package.');
    if (!/^[1-9]\d*dp$/.test(widget.minWidth) || !/^[1-9]\d*dp$/.test(widget.minHeight))
      throw new Error('Widget minimum sizes must be positive integer dp values.');
    if (widget.previewImage || widget.widgetFeatures || options.fonts?.length)
      throw new Error(
        'Extend the local widget adapter before adding previews, configuration activities or custom fonts.',
      );
  }

  config = withAndroidManifest(config, (mod) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    application.receiver ??= [];
    application.service ??= [];
    if (
      !application.service.some(
        (service) =>
          service.$['android:name'] === 'com.reactnativeandroidwidget.RNWidgetCollectionService',
      )
    ) {
      application.service.push({
        $: {
          'android:name': 'com.reactnativeandroidwidget.RNWidgetCollectionService',
          'android:permission': 'android.permission.BIND_REMOTEVIEWS',
          'android:exported': 'false',
        },
      });
    }
    for (const widget of widgets) {
      const provider = `${widget.packageName ?? `${appPackage}.widget`}.${widget.name}`;
      const receiverName = provider.startsWith(`${appPackage}.`)
        ? provider.slice(appPackage.length)
        : provider;
      application.receiver = application.receiver.filter(
        (receiver) =>
          receiver.$['android:name'] !== receiverName && receiver.$['android:name'] !== provider,
      );
      application.receiver.push({
        $: {
          'android:name': receiverName,
          'android:exported': 'false',
          'android:label': widget.label ?? widget.name,
        },
        'intent-filter': [
          {
            action: [
              { $: { 'android:name': 'android.appwidget.action.APPWIDGET_UPDATE' } },
              { $: { 'android:name': `${appPackage}.WIDGET_CLICK` } },
            ],
          },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.appwidget.provider',
              'android:resource': `@xml/widgetprovider_${widget.name.toLowerCase()}`,
            },
          },
        ],
      });
    }
    return mod;
  });

  return withDangerousMod(config, [
    'android',
    async (mod) => {
      const sourceRoot = path.join(mod.modRequest.platformProjectRoot, 'app', 'src', 'main');
      const xmlDirectory = path.join(sourceRoot, 'res', 'xml');
      await fs.mkdir(xmlDirectory, { recursive: true });
      const valuesDirectory = path.join(sourceRoot, 'res', 'values');
      await fs.mkdir(valuesDirectory, { recursive: true });
      const descriptions = widgets
        .filter((widget) => widget.description)
        .map(
          (widget) =>
            `  <string name="widget_${widget.name.toLowerCase()}_description" translatable="false">${xml(widget.description.replace(/'/g, "\\'"))}</string>`,
        )
        .join('\n');
      await fs.writeFile(
        path.join(valuesDirectory, 'upmark_widgets.xml'),
        `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n${descriptions}\n</resources>\n`,
      );
      for (const widget of widgets) {
        const packageName = widget.packageName ?? `${appPackage}.widget`;
        const javaDirectory = path.join(sourceRoot, 'java', ...packageName.split('.'));
        await fs.mkdir(javaDirectory, { recursive: true });
        await fs.writeFile(
          path.join(javaDirectory, `${widget.name}.java`),
          `package ${packageName};\n\nimport com.reactnativeandroidwidget.RNWidgetProvider;\n\npublic class ${widget.name} extends RNWidgetProvider {}\n`,
        );
        const attributes = {
          minWidth: widget.minWidth,
          minHeight: widget.minHeight,
          targetCellWidth: widget.targetCellWidth,
          targetCellHeight: widget.targetCellHeight,
          maxResizeWidth: widget.maxResizeWidth,
          maxResizeHeight: widget.maxResizeHeight,
          resizeMode: widget.resizeMode ?? 'none',
          initialLayout: '@layout/rn_widget',
          description: widget.description
            ? `@string/widget_${widget.name.toLowerCase()}_description`
            : undefined,
          updatePeriodMillis: widget.updatePeriodMillis
            ? Math.max(1_800_000, widget.updatePeriodMillis)
            : 0,
          widgetCategory: widget.widgetCategory ?? 'home_screen',
        };
        const encoded = Object.entries(attributes)
          .filter(([, value]) => value !== undefined)
          .map(([key, value]) => `    android:${key}="${xml(value)}"`)
          .join('\n');
        await fs.writeFile(
          path.join(xmlDirectory, `widgetprovider_${widget.name.toLowerCase()}.xml`),
          `<?xml version="1.0" encoding="utf-8"?>\n<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"\n${encoded}\n/>\n`,
        );
      }
      return mod;
    },
  ]);
};
