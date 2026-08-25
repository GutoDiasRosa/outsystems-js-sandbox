// Wait for the deviceready event before using any of Cordova's device APIs.
// See https://cordova.apache.org/docs/en/latest/cordova/events/events.html#deviceready
document.addEventListener('deviceready', onDeviceReady, false);

function onDeviceReady() {
    console.log('Running cordova-' + cordova.platformId + '@' + cordova.version);
    document.getElementById('deviceready').classList.add('ready');

    var info = OSMock.getDeviceInfo();
    document.getElementById('device-summary').textContent = info
        ? (info.platform + ' ' + info.version + ' (' + info.model + ')')
        : cordova.platformId;

    document.getElementById('run-btn').addEventListener('click', runSandbox);
    document.getElementById('btn-device-info').addEventListener('click', showDeviceInfo);
    document.getElementById('btn-network-info').addEventListener('click', showNetworkInfo);
    document.getElementById('btn-geolocation').addEventListener('click', showLocation);
    document.getElementById('btn-vibrate').addEventListener('click', doVibrate);
}

function formatLogs(logs) {
    if (!logs.length) return '(no console output)';
    return logs.map(function (entry) {
        var level = entry[0];
        var args = entry[1].map(function (a) {
            return typeof a === 'object' ? JSON.stringify(a) : String(a);
        }).join(' ');
        return '[' + level + '] ' + args;
    }).join('\n');
}

function runSandbox() {
    var code = document.getElementById('code-input').value;
    var paramsJson = document.getElementById('params-input').value;

    var consoleOut = document.getElementById('console-output');
    var paramsOut = document.getElementById('params-output');

    consoleOut.textContent = 'Running...';
    paramsOut.textContent = '(pending)';

    OSMock.runAction(code, paramsJson, function (result) {
        if (result.error) {
            consoleOut.textContent = formatLogs(result.logs) + '\n\n[error] ' + result.error;
        } else {
            consoleOut.textContent = formatLogs(result.logs);
        }

        paramsOut.textContent = result.parameters ? JSON.stringify(result.parameters, null, 2) : '(none)';
    });
}

function showDeviceInfo() {
    var info = OSMock.getDeviceInfo();
    document.getElementById('plugin-output').textContent = info
        ? JSON.stringify(info, null, 2)
        : 'cordova-plugin-device not available';
}

function showNetworkInfo() {
    var info = OSMock.getNetworkInfo();
    document.getElementById('plugin-output').textContent = info
        ? JSON.stringify(info, null, 2)
        : 'cordova-plugin-network-information not available';
}

function showLocation() {
    var out = document.getElementById('plugin-output');
    out.textContent = 'Requesting location...';
    OSMock.getLocation(function (coords) {
        out.textContent = JSON.stringify(coords, null, 2);
    }, function (err) {
        out.textContent = 'Error: ' + (err.message || JSON.stringify(err));
    });
}

function doVibrate() {
    var ok = OSMock.vibrate(300);
    document.getElementById('plugin-output').textContent = ok
        ? 'Vibrate triggered (300ms)'
        : 'cordova-plugin-vibration not available';
}
