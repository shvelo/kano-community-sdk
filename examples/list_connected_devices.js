/**
This example will list all the available/connected Kano devices and filter it
by its classes.
*/

import { DeviceManager, RetailPixelKit, MotionSensorKit } from "../src/index.js";

DeviceManager.listConnectedDevices().then((devices) => {
  console.log(`Found ${devices.length} connected devices`);
  let availableMotionSensors = devices.filter((device) => {
    return device instanceof MotionSensorKit;
  });
  let availablePixelKits = devices.filter((device) => {
    return device instanceof RetailPixelKit;
  });
  console.log(
    `Found ${availableMotionSensors.length} available Motion Sensor Kits`
  );
  console.log(`Found ${availablePixelKits.length} available Pixel Kits`);
});
