import { SerialPort } from "serialport";
import { MockBinding } from "@serialport/binding-mock";
import { MotionSensorKit } from "../../communitysdk.js";

SerialPort.binding = MockBinding;

const MSK_PATH = "MSK_PATH";
const getMockMSK = () => {
  MockBinding.createPort(MSK_PATH, {
    vendorId: "2341",
    productId: "814e",
  });
  return new MotionSensorKit({
    path: MSK_PATH,
  });
};

describe("MotionSensorKit", () => {
  describe("Connect to motion sensor", () => {
    it("Require serial port path", () => {
      expect(() => new MotionSensorKit()).toThrow("Path is required.");
    });
    it("Resolve promise once serial connection is stablished", async () => {
      const msk = getMockMSK();
      const device = await msk.connect();
      assert.ok(device instanceof MotionSensorKit);
      assert.ok(device.port.isOpen);
      assert.equal(device.port.path, MSK_PATH);
    });
  });
  describe("Send motion sensor data", () => {
    it("Set mode to proximity", async () => {
      expect.assertions(3);
      const msk = getMockMSK();
      msk.once("rpc-request", (data) => {
        const objRequest = JSON.parse(data);
        assert.equal(objRequest.method, "set-mode");
        assert.equal(objRequest.params[0].mode, "proximity");
        msk.emit("rpc-response", {
          id: objRequest.id,
          err: null,
          value: null,
        });
      });
      const device = await msk.connect();
      const result = await device.setMode("proximity");
      expect(result.err).toBeNull();
    });
    it("Set mode to gesture", async () => {
      const msk = getMockMSK();
      msk.once("rpc-request", (data) => {
        const objRequest = JSON.parse(data);
        assert.equal(objRequest.method, "set-mode");
        assert.equal(objRequest.params[0].mode, "gesture");
        msk.emit("rpc-response", {
          id: objRequest.id,
          err: null,
          value: null,
        });
      });
      const device = await msk.connect();
      const result = await device.setMode("gesture");
      expect(result.err).toBeNull();
    });
    it("Fail setting wrong mode", async () => {
      const msk = getMockMSK();
      const device = await msk.connect();
      await expect(device.setMode("telekinesis")).rejects();
    });
    it("Set polling interval", async () => {
      const INTERVAL = 100;
      const msk = getMockMSK();
      msk.once("rpc-request", (data) => {
        const objRequest = JSON.parse(data);
        assert.equal(objRequest.method, "set-interval");
        assert.equal(objRequest.params[0].interval, INTERVAL);
        msk.emit("rpc-response", {
          id: objRequest.id,
          err: null,
          value: null,
        });
      });
      const device = await msk.connect();
      const result = await device.setInterval(INTERVAL);
      expect(result.err).toBeNull();
    });
    it("Fail setting invalid polling interval", async () => {
      const INTERVAL = "100";
      const msk = getMockMSK();
      const device = await msk.connect();
      await expect(device.setInterval(INTERVAL)).rejects();
    });
  });
  describe("Receive motion sensor data/events", () => {
    it("Trigger correct event when get proximity data", async () => {
      expect.assertions(1);
      const mockProximity = 127;
      const msk = getMockMSK();
      msk.once("proximity", (proximity) => {
        assert.equal(proximity, mockProximity);
      });
      const device = await msk.connect();
      device.lineReader.emit(
        "line",
        `{"type": "event", "name": "proximity-data", "detail": {"proximity": ${mockProximity}}}`
      );
    });
    it("Trigger correct event when get gesture data", async () => {
      expect.assertions(1);
      const mockGesture = "left";
      const msk = getMockMSK();
      msk.once("gesture", (gesture) => {
        assert.equal(gesture, mockGesture);
      });
      const device = await msk.connect();
      device.lineReader.emit(
        "line",
        `{"type": "event", "name": "gesture", "detail": {"type": "${mockGesture}"}}`
      );
    });
    it("Trigger correct event when get error", async () => {
      expect.assertions(2);
      const ERROR_MSG = "Couldn't decode JSON";
      const msk = getMockMSK();
      msk.once("error-message", (msg) => {
        assert.ok(msg);
        assert.equal(msg, ERROR_MSG);
      });
      const device = await msk.connect();
      device.lineReader.emit(
        "line",
        `{"type": "event", "name": "error", "detail": { "msg": "${ERROR_MSG}" }}`
      );
    });
  });
});
