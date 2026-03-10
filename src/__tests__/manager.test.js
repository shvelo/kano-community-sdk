import { SerialPort } from "serialport";
import {
  MotionSensorKit,
  RetailPixelKit,
  DeviceManager,
} from "../../communitysdk.js";

vi.mock(import('serialport'), async (importActual) => ({
  SerialPort: (await importActual()).SerialPortMock
}))

describe("DeviceManager", () => {
  describe("Listing available devices", () => {
    afterEach(() => SerialPort.binding.reset())
    it("Should not list devices without  pid and vid", async () => {
      SerialPort.binding.createPort("WRONG_DEVICE", {
        vendorId: undefined,
        productId: undefined,
      });
      const devices = await DeviceManager.listConnectedDevices();
      assert.equal(devices.length, 0);
    });
    it("Should not list devices with non-kano pid and vid", async () => {
      SerialPort.binding.createPort("WRONG_DEVICE", {
        vendorId: "wrong",
        productId: "wrong",
      });
      const devices = await DeviceManager.listConnectedDevices();
      assert.equal(devices.length, 0);
    });
    it("Should list devices with the correct pid and vid", async () => {
      SerialPort.binding.createPort("MOTION_SENSOR_KIT", {
        vendorId: "2341",
        productId: "814e",
      });
      SerialPort.binding.createPort("RETAIL_PIXEL_KIT", {
        vendorId: "0403",
        productId: "6015",
      });
      const devices = await DeviceManager.listConnectedDevices();
      assert.equal(devices.length, 2);
    });
    it("Should resolve list promise with the device instances", async () => {
      SerialPort.binding.createPort("MOTION_SENSOR_KIT", {
        vendorId: "2341",
        productId: "814e",
      });
      SerialPort.binding.createPort("RETAIL_PIXEL_KIT", {
        vendorId: "0403",
        productId: "6015",
      });
      const devices = await DeviceManager.listConnectedDevices();
      assert.equal(devices.length, 2);
      assert.ok(devices[0] instanceof MotionSensorKit);
      assert.ok(devices[1] instanceof RetailPixelKit);
    });
  });
});
