/**
 * Fake browser-platform implementation of cordova-pdf-generator's "PDFService".
 *
 * cordova-pdf-generator only ships native code for android/ios (see its
 * plugin.xml) - there is no browser proxy, so cordova.exec(..., "PDFService",
 * "htmlToPDF", ...) has nowhere to go on the browser platform and fails with
 * "Missing Command Error". This registers a fake handler purely so you can
 * exercise the $parameters / $resolve / Success / Fail wiring of your
 * OutSystems action here. UNLIKE the OSMock device/network/geolocation/vibrate
 * wrappers, this is a SIMULATION, not the real bridge: it ignores your actual
 * HTML/URL and always returns the same placeholder PDF. Validate the real
 * rendering on an actual Android/iOS build before trusting the output.
 */
(function () {
    'use strict';

    // cordova.commandProxy is only wired up as part of the plugin loading
    // sequence (modulemapper.clobbers just queues the intent; the actual
    // assignment happens inside pluginloader.load()), which finishes some
    // time AFTER this script tag runs but BEFORE "deviceready" fires. So the
    // proxy has to be registered from a deviceready handler, not at the top
    // level - registering earlier is a silent no-op (cordova.commandProxy is
    // still undefined at that point).
    document.addEventListener('deviceready', function () {
        if (!window.cordova || !cordova.commandProxy) return;

        var SAMPLE_PDF = '%PDF-1.1\n' +
            '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n' +
            '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
            '3 0 obj<</Type/Page/MediaBox[0 0 200 200]>>endobj\n' +
            'trailer<</Root 1 0 R>>';

        cordova.commandProxy.add('PDFService', {
            // args = [url, data, docSize, landscape, type, fileName, baseUrl] - see
            // plugins/cordova-pdf-generator/www/pdf.js
            htmlToPDF: function (success, error, args) {
                var url = args[0];
                var data = args[1];
                var type = args[4] || 'base64';

                if (!url && !data) {
                    error('No URL or HTML Data found.');
                    return;
                }

                // Simulate the async native round-trip.
                setTimeout(function () {
                    if (type === 'base64') {
                        success(btoa(SAMPLE_PDF));
                    } else {
                        success('file:///simulated/browser/sandbox.pdf');
                    }
                }, 300);
            }
        });
    }, false);
})();
