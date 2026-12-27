/**
 * Test setup: Hey Zuby's own tests run with it in the product whatever `HEY_ZUBY_AVAILABLE` says; a test of the switch
 * turns it off for itself (`setHeyZubyAvailableForTests`).
 */
import { setHeyZubyAvailableForTests } from '@zuby/protocol';

setHeyZubyAvailableForTests(true);
