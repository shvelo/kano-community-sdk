/**
This example will scan for available networks, get battery and wifi status from
the Pixel Kit.
*/
import { RetailPixelKit, DeviceManager } from '../communitysdk.js';

const devices = await DeviceManager.listConnectedDevices();
// Filter devices to find a Motion Sensor Kit
let rpk = devices.find((device) => {
    return device instanceof RetailPixelKit;
});
if(!rpk) {
    console.log('No Pixel Kit was found :(');
} else {
    console.log('Pixel Kit found!');
    rpk.scanWifi()
    .then((data) => {
        console.log('Available networks:');
        console.log(data);
    });
    rpk.getBatteryStatus()
    .then((data) => {
        console.log('Battery status:');
        console.log(data);
    });
    rpk.getWifiStatus()
    .then((data) => {
        console.log('Wifi status:');
        console.log(data);
    });
}
