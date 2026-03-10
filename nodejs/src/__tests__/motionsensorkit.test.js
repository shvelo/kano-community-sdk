import { SerialPort } from "serialport";
import { MotionSensorKit } from "../../communitysdk.js";

vi.mock(import("serialport"), async (importActual) => ({
  SerialPort: (await importActual()).SerialPortMock,
}));

const MSK_PATH = "MSK_PATH";
const getMockMSK = () => {
  SerialPort.binding.createPort(MSK_PATH, {
    vendorId: "2341",
    productId: "814e",
  });
  return new MotionSensorKit({
    path: MSK_PATH,
  });
};

describe("MotionSensorKit", () => {
  describe("Connect to motion sensor", () => {
    afterEach(() => SerialPort.binding.reset());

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
    afterEach(() => SerialPort.binding.reset());

    it("Set mode to proximity", async () => {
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
      await expect(() => device.setMode("telekinesis")).toThrow();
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
      await expect(() => device.setInterval(INTERVAL)).toThrow("Motion sensor interval must be a number.");
    });
  });
  describe("Receive motion sensor data/events", () => {
    afterEach(() => SerialPort.binding.reset());

    it("Trigger correct event when get proximity data", async () => {
      const mockProximity = 127;
      const msk = getMockMSK();
      const promise = new Promise((resolve) =>
        msk.once("proximity", (proximity) => {
          assert.equal(proximity, mockProximity);
          resolve();
        })
      );
      const device = await msk.connect();
      device.lineReader.emit(
        "line",
        `{"type": "event", "name": "proximity-data", "detail": {"proximity": ${mockProximity}}}`
      );
      await promise;
    });
    it("Trigger correct event when get gesture data", async () => {
      const mockGesture = "left";
      const msk = getMockMSK();
      const promise = new Promise((resolve) =>
        msk.once("gesture", (gesture) => {
          assert.equal(gesture, mockGesture);
          resolve();
        })
      );
      const device = await msk.connect();
      device.lineReader.emit(
        "line",
        `{"type": "event", "name": "gesture", "detail": {"type": "${mockGesture}"}}`
      );
      await promise;
    });
    it("Trigger correct event when get error", async () => {
      const ERROR_MSG = "Couldn't decode JSON";
      const msk = getMockMSK();
      const promise = new Promise((resolve) =>
        msk.once("error-message", (msg) => {
          assert.ok(msg);
          assert.equal(msg, ERROR_MSG);
          resolve();
        })
      );
      const device = await msk.connect();
      device.lineReader.emit(
        "line",
        `{"type": "event", "name": "error", "detail": { "msg": "${ERROR_MSG}" }}`
      );
      await promise;
    });
  });
});
