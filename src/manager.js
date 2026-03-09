import { SerialPort } from "serialport";
import { RetailPixelKit } from "./retailpixelkit.js";
import { MotionSensorKit } from "./motionsensorkit.js";

const vendorIds = {
  "2341": "msk",
  "0403": "rpk",
};
const productIds = {
  "814e": "msk",
  "6015": "rpk",
};

export class DeviceManager {
  /**
   * Request all the connected Kano devices. It resolves the promise with an array
   * of classes representing the connected devices and ready to use (no need to
   * connect or configure).
   *
   * @return {Promise}
   */
  static async listConnectedDevices() {
    const ports = await SerialPort.list();
    // Filter only ids that exist on the `vendorIds` dictionary
    let serialPorts = ports.filter((port) => {
      if (port.vendorId && port.productId) {
        let vid = port.vendorId.toLowerCase();
        let pid = port.productId.toLowerCase();
        return vendorIds[vid] && productIds[pid];
      }
    });


    let devicesPromise = serialPorts.map((port) => {
      switch (vendorIds[port.vendorId]) {
        case "msk":
          let msk = new MotionSensorKit({
            path: port.path,
            SerialChannel: this.SerialChannel,
          });
          return msk.connect();
        case "rpk":
          let rpk = new RetailPixelKit({
            path: port.path,
            SerialChannel: this.SerialChannel,
          });
          return rpk.connect();
        default:
      }
    });
    return Promise.all(devicesPromise);
  }
}
