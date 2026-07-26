import { Platform } from 'react-native';
import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { handleWidgetTask } from './index';

if (Platform.OS === 'android') registerWidgetTaskHandler(handleWidgetTask);
