// Hindi: every area's strings, as one language the desktop loads on its own (`locale.ts`)
import type { Dictionary } from '../types';
import core from '../areas/core/hi';
import shared from '../areas/shared/hi';
import prefs from '../areas/prefs/hi';
import cloud from '../areas/cloud/hi';
import chat from '../areas/chat/hi';
import shell from '../areas/shell/hi';
import main from '../areas/main/hi';
import heyZuby from '../areas/heyZuby/hi';

const strings: Dictionary = { ...core, ...shared, ...prefs, ...cloud, ...chat, ...shell, ...main, ...heyZuby };
export default strings;
