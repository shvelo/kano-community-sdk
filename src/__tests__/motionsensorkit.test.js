import { SerialPort } from "serialport";
import { MockBinding } from "@serialport/binding-mock";
import {
  MotionSensorKit,
  RetailPixelKit,
  DeviceManager,
} from "../../communitysdk.js";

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
    it("Require serial port path", (done) => {
      try {
        const msk = new MotionSensorKit();
        done(
          new Error(
            `Shouldn't be able to instantiate Motion Sensor without specifying its path.`
          )
        );
      } catch (e) {
        ok(e);
        equal(e.message, "Path is required.");
        done();
      }
    });
    it("Resolve promise once serial connection is stablished", (done) => {
      const msk = getMockMSK();
      msk
        .connect()
        .then((device) => {
          ok(device instanceof MotionSensorKit);
          ok(device.port.isOpen);
          equal(device.port.path, MSK_PATH);
          reset();
          done();
        })
        .catch(done);
    });
  });
  describe("Send motion sensor data", () => {
    it("Set mode to proximity", (done) => {
      const msk = getMockMSK();
      msk.once("rpc-request", (data) => {
        const objRequest = JSON.parse(data);
        equal(objRequest.method, "set-mode");
        equal(objRequest.params[0].mode, "proximity");
        msk.emit("rpc-response", {
          id: objRequest.id,
          err: null,
          value: null,
        });
      });
      msk
        .connect()
        .then((device) => device.setMode("proximity"))
        .then((result) => {
          reset();
          if (result.err != null) {
            done(new Error(result.err));
          } else {
            reset();
            done();
          }
        })
        .catch(done);
    });
    it("Set mode to gesture", (done) => {
      const msk = getMockMSK();
      msk.once("rpc-request", (data) => {
        const objRequest = JSON.parse(data);
        equal(objRequest.method, "set-mode");
        equal(objRequest.params[0].mode, "gesture");
        msk.emit("rpc-response", {
          id: objRequest.id,
          err: null,
          value: null,
        });
      });
      msk
        .connect()
        .then((device) => device.setMode("gesture"))
        .then((result) => {
          if (result.err != null) {
            done(new Error(result.err));
          } else {
            reset();
            done();
          }
        })
        .catch(done);
    });
    it("Fail setting wrong mode", (done) => {
      const msk = getMockMSK();
      msk
        .connect()
        .then((device) => device.setMode("telekinesis"))
        .then((result) => {
          done(new Error(`Shouldn't resolve with invalid mode.`));
        })
        .catch((err) => {
          reset();
          done();
        });
    });
    it("Set polling interval", (done) => {
      const INTERVAL = 100;
      const msk = getMockMSK();
      msk.once("rpc-request", (data) => {
        const objRequest = JSON.parse(data);
        equal(objRequest.method, "set-interval");
        equal(objRequest.params[0].interval, INTERVAL);
        msk.emit("rpc-response", {
          id: objRequest.id,
          err: null,
          value: null,
        });
      });
      msk
        .connect()
        .then((device) => device.setInterval(INTERVAL))
        .then((result) => {
          if (result.err != null) {
            done(new Error(result.err));
          } else {
            reset();
            done();
          }
        })
        .catch(done);
    });
    it("Fail setting invalid polling interval", (done) => {
      const INTERVAL = "100";
      const msk = getMockMSK();
      msk
        .connect()
        .then((device) => device.setInterval(INTERVAL))
        .then((result) => {
          done(new Error(`Shouldn't resolve with invalid interval.`));
        })
        .catch((err) => {
          reset();
          done();
        });
    });
  });
  describe("Receive motion sensor data/events", () => {
    it("Trigger correct event when get proximity data", (done) => {
      const mockProximity = 127;
      const msk = getMockMSK();
      msk.once("proximity", (proximity) => {
        equal(proximity, mockProximity);
        done();
      });
      msk.connect().then((device) => {
        device.lineReader.emit(
          "line",
          `{"type": "event", "name": "proximity-data", "detail": {"proximity": ${mockProximity}}}`
        );
      });
    });
    it("Trigger correct event when get gesture data", (done) => {
      const mockGesture = "left";
      const msk = getMockMSK();
      msk.once("gesture", (gesture) => {
        equal(gesture, mockGesture);
        done();
      });
      msk.connect().then((device) => {
        device.lineReader.emit(
          "line",
          `{"type": "event", "name": "gesture", "detail": {"type": "${mockGesture}"}}`
        );
      });
    });
    it("Trigger correct event when get error", (done) => {
      const ERROR_MSG = "Couldn't decode JSON";
      const msk = getMockMSK();
      msk.once("error-message", (msg) => {
        ok(msg);
        equal(msg, ERROR_MSG);
        done();
      });
      msk.connect().then((device) => {
        device.lineReader.emit(
          "line",
          `{"type": "event", "name": "error", "detail": { "msg": "${ERROR_MSG}" }}`
        );
      });
    });
  });
});
