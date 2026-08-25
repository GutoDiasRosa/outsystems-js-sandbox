/**
 * OutSystems runtime mock for local testing.
 *
 * Emulates the two pieces of the client-side surface that OutSystems
 * exposes to hand-written JavaScript, so you can iterate on a snippet here
 * before pasting it into Service Studio:
 *
 *   1. JavaScript node / Client Action ("$parameters")
 *      In OutSystems, a JavaScript node receives an implicit object with one
 *      property per Input/Output parameter of the action. You read inputs as
 *      `$parameters.MyInput` and write outputs as `$parameters.MyOutput = ...`.
 *      `OSMock.runAction(code, parametersJson)` reproduces that: it builds a
 *      `$parameters` object from the JSON you provide, runs your code with it
 *      in scope, and shows you the resulting object afterwards (your "output
 *      parameters").
 *
 *   2. The device/plugin bridge
 *      OutSystems Mobile apps are themselves Cordova apps under the hood —
 *      the "Advanced > Device" blocks (Camera, Geolocation, Vibrate, Device
 *      Info, Network) are thin wrappers around the same cordova-plugin-*
 *      packages installed in this project. Calling them here through the
 *      real Cordova bridge is a faithful test of what happens on-device,
 *      NOT a simulation.
 *
 * What this does NOT reproduce: Reactive Web's compiled screen/data-binding
 * layer, server-side actions, or OutSystems' internal Extensibility APIs.
 * This is a sandbox for the JavaScript itself, not a full app.
 */
(function (global) {
    'use strict';

    var OSMock = {};

    /**
     * Runs `code` as if it were the body of an OutSystems JavaScript node.
     * `parametersJson` is a JSON string describing the input parameters
     * (e.g. '{"Name": "Ana", "Count": 3}').
     *
     * Like a real OutSystems Client Action, `code` also gets `$resolve()` /
     * `$reject(reason)` in scope so async snippets (anything that hands a
     * callback to a Cordova plugin, `fetch`, `setTimeout`, ...) can signal
     * completion later instead of just returning synchronously. Because of
     * that, this is now async: pass `callback(result)` to receive
     * `{ parameters, logs, error, returnValue }` once the action settles.
     *
     * Whether "settling" happens right away or waits is decided up front by
     * a simple source-text check: if `code` mentions `$resolve(`/`$reject(`
     * anywhere, it's treated as an async action and the mock waits for one
     * of them to actually be called (with a generous timeout as a safety
     * net, in case the snippet forgets to call either). Otherwise it's
     * treated as plain synchronous code and settles as soon as it returns.
     * This matters because a snippet can call an async API (like a Cordova
     * plugin) that returns immediately but only invokes its own
     * success/fail callback - which calls $resolve/$reject - later; without
     * this check the mock would wrongly declare the action "done" the
     * instant the synchronous part of the code returns, before the plugin's
     * callback (and its $parameters updates) ever ran.
     */
    OSMock.runAction = function (code, parametersJson, callback) {
        var logs = [];
        var parameters;

        try {
            parameters = parametersJson && parametersJson.trim() ? JSON.parse(parametersJson) : {};
        } catch (e) {
            callback({ parameters: null, logs: logs, error: 'Invalid $parameters JSON: ' + e.message, returnValue: undefined });
            return;
        }

        var sandboxConsole = {
            log: function () { logs.push(['log', Array.prototype.slice.call(arguments)]); },
            warn: function () { logs.push(['warn', Array.prototype.slice.call(arguments)]); },
            error: function () { logs.push(['error', Array.prototype.slice.call(arguments)]); },
            info: function () { logs.push(['info', Array.prototype.slice.call(arguments)]); }
        };

        var returnValue;
        var settled = false;

        function settle(error) {
            if (settled) return;
            settled = true;
            callback({ parameters: parameters, logs: logs, error: error || null, returnValue: returnValue });
        }

        var $resolve = function () { settle(null); };
        var $reject = function (reason) { settle(reason ? String(reason) : 'Action rejected'); };
        var isAsyncAction = /\$resolve\s*\(|\$reject\s*\(/.test(code);

        try {
            // eslint-disable-next-line no-new-func
            var fn = new Function('$parameters', 'console', '$', '$resolve', '$reject', code);
            returnValue = fn(parameters, sandboxConsole, global.jQuery, $resolve, $reject);
        } catch (e) {
            settle(e.message);
            return;
        }

        if (isAsyncAction) {
            // Wait for $resolve()/$reject() to actually be called, with a safety-net
            // timeout in case the snippet forgets to call either.
            setTimeout(function () {
                settle('Action timed out: $resolve()/$reject() was never called within 15s.');
            }, 15000);
        } else {
            // Plain synchronous code (no $resolve/$reject in sight) is done as soon as it returns.
            settle(null);
        }
    };

    /** Snapshot of cordova-plugin-device, the mobile equivalent of "Device Info". */
    OSMock.getDeviceInfo = function () {
        if (!global.device) return null;
        return {
            cordova: global.device.cordova,
            model: global.device.model,
            platform: global.device.platform,
            uuid: global.device.uuid,
            version: global.device.version,
            manufacturer: global.device.manufacturer,
            isVirtual: global.device.isVirtual
        };
    };

    /** Wraps cordova-plugin-network-information, the "Network Info" block. */
    OSMock.getNetworkInfo = function () {
        if (!global.navigator || !global.navigator.connection) return null;
        return { type: global.navigator.connection.type };
    };

    /** Wraps cordova-plugin-geolocation, the "GetLocation" block. */
    OSMock.getLocation = function (onSuccess, onError) {
        if (!global.navigator || !global.navigator.geolocation) {
            onError({ message: 'geolocation plugin not available' });
            return;
        }
        global.navigator.geolocation.getCurrentPosition(function (pos) {
            onSuccess({
                latitude: pos.coords.latitude,
                longitude: pos.coords.longitude,
                accuracy: pos.coords.accuracy
            });
        }, onError, { timeout: 10000 });
    };

    /** Wraps cordova-plugin-vibration, the "Vibrate" block. */
    OSMock.vibrate = function (ms) {
        if (global.navigator && global.navigator.vibrate) {
            global.navigator.vibrate(ms || 200);
            return true;
        }
        return false;
    };

    global.OSMock = OSMock;
})(window);
