import { WebSocketServer, WebSocket } from "ws";
import { SerialPort } from "serialport";
import { MockBinding } from "@serialport/binding-mock";
import {
  MotionSensorKit,
  RetailPixelKit,
  DeviceManager,
} from "../../communitysdk.js";

SerialPort.binding = MockBinding;

const RPK_PATH = "RPK_PATH";
const RPK_IP = "127.0.0.1";
const getMockWSServer = () => {
  const wss = new WebSocketServer({ port: 9998 });
  return wss;
};
const getMockRPK = (path, ip) => {
  MockBinding.createPort(path, {
    vendorId: "0403",
    productId: "6015",
  });
  return new RetailPixelKit({
    path: path,
    ip: ip,
  });
};
describe("RetailPixelKit", () => {
  describe("Connect to Pixel Kit", () => {
    it("Should fail if instantiating without either `path` or `ip`", () => {
      try {
        const rpk = new RetailPixelKit();
      } catch (e) {
        assert.equal(e.message, "Path or ip address are required");
      }
    });
    it("Should resolve promise once serial connection is stablished", async () => {
      const rpk = getMockRPK(RPK_PATH);
      const device = await rpk.connect();
      assert.ok(device instanceof PixelKit);
      assert.ok(device.port.isOpen);
      assert.equal(device.port.path, RPK_PATH);
    });
    it("Should resolve promise websocket connection is stablished", async () => {
      const rpk = getMockRPK(null, RPK_IP);
      const wss = getMockWSServer();
      const device = await rpk.connect();
      ok(device instanceof RetailPixelKit);
      equal(device.ip, RPK_IP);
      equal(device.ws.readyState, WebSocket.OPEN);
      done();
      wss.close();
    });
    it("Should prefer serial connection over websocket", async () => {
      const rpk = getMockRPK(RPK_PATH, RPK_IP);
      const device = await rpk.connect();
      ok(device instanceof PixelKit);
      ok(device.port.isOpen);
      equal(device.port.path, RPK_PATH);
      ok(!device.ip);
      ok(!device.ws);
    });
  });

  describe("Send pixel kit data", () => {
    it("Should get battery status", (done) => {
      const rpk = getMockRPK(RPK_PATH);
      rpk.once("rpc-request", (data) => {
        const objRequest = JSON.parse(data);
        equal(objRequest.method, "battery-status");
        rpk.emit("rpc-response", {
          id: objRequest.id,
          err: 0,
          value: {
            status: "Discharging",
            percent: "60",
          },
        });
      });
      rpk
        .connect()
        .then((device) => device.getBatteryStatus())
        .then((data) => {
          ok(!data.err);
          ok(data.value.status);
          ok(data.value.percent);
          reset();
          done();
        })
        .catch(done);
    });
    it("Should get wifi status", (done) => {
      const rpk = getMockRPK(RPK_PATH);
      rpk.once("rpc-request", (data) => {
        const objRequest = JSON.parse(data);
        equal(objRequest.method, "wifi-status");
        rpk.emit("rpc-response", {
          id: objRequest.id,
          err: 0,
          value: {
            ssid: "",
            mac_address: "30AEA4394048",
            ip: "0.0.0.0",
            port: "9998",
            netmask: "0.0.0.0",
            gateway: "0.0.0.0",
            connected: false,
          },
        });
      });
      rpk
        .connect()
        .then((device) => device.getWifiStatus())
        .then((data) => {
          ok(!data.err);
          notEqual(data.value.ssid, undefined);
          ok(data.value.mac_address);
          ok(data.value.ip);
          ok(data.value.port);
          ok(data.value.netmask);
          ok(data.value.gateway);
          notEqual(data.value.connected, undefined);
          reset();
          done();
        })
        .catch(done);
    });
    it("Should get list of available wifi networks", (done) => {
      const rpk = getMockRPK(RPK_PATH);
      rpk.once("rpc-request", (data) => {
        const objRequest = JSON.parse(data);
        equal(objRequest.method, "wifi-scan");
        rpk.emit("rpc-response", {
          id: objRequest.id,
          err: 0,
          value: [{ ssid: "NETWORK", signal: 77, security: 3 }],
        });
      });
      rpk
        .connect()
        .then((device) => device.scanWifi())
        .then((data) => {
          ok(!data.err);
          ok(data.value instanceof Array);
          reset();
          done();
        })
        .catch(done);
    });
    it("Should connect to wifi network", (done) => {
      const rpk = getMockRPK(RPK_PATH);
      rpk.once("rpc-request", (data) => {
        const objRequest = JSON.parse(data);
        equal(objRequest.method, "wifi-connect");
        rpk.emit("rpc-response", {
          id: objRequest.id,
          err: 0,
          value: {
            ssid: "NETWORK",
            mac_address: "30AEA4394099",
            ip: "192.168.0.2",
            port: "9998",
            netmask: "255.255.255.0",
            gateway: "192.168.0.1",
            connected: true,
            signal: 70,
          },
        });
      });
      rpk
        .connect()
        .then((device) => device.connectToWifi("NETWORK", "PASSWORD"))
        .then((data) => {
          ok(!data.err);
          equal(data.value.ssid, "NETWORK");
          ok(data.value.mac_address);
          ok(data.value.ip);
          ok(data.value.port);
          ok(data.value.netmask);
          ok(data.value.gateway);
          ok(data.value.connected);
          reset();
          done();
        })
        .catch(done);
    });
    it("Should get an error when failing to connect to wifi", (done) => {
      const rpk = getMockRPK(RPK_PATH);
      rpk.once("rpc-request", (data) => {
        const objRequest = JSON.parse(data);
        equal(objRequest.method, "wifi-connect");
        rpk.emit("rpc-response", {
          id: objRequest.id,
          err: 5,
          value: null,
        });
      });
      rpk
        .connect()
        .then((device) => device.connectToWifi("NETWORK", "BAD_PASSWORD"))
        .then((data) => {
          reset();
          done(new Error(`Shouldn't resolve promise.`));
        })
        .catch((err) => {
          equal(err.message, 5);
          done();
        });
    });
    it("Should convert array of hexadecimal colors to rgb565/base64", () => {
      const rpk = getMockRPK(RPK_PATH);
      const expectedResult =
        "/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////w==";
      const hexColors = [];
      for (let i = 0; i < 128; i++) {
        hexColors.push("#FFFFFF");
      }
      const result = rpk.hexToBase64Colors(hexColors);
      equal(result, expectedResult);
    });
    it("Should stream framebuffer", (done) => {
      const rpk = getMockRPK(RPK_PATH);
      const hexColors = [];
      for (let i = 0; i < 128; i++) {
        hexColors.push("#FFFFFF");
      }
      rpk.once("rpc-request", (data) => {
        const objRequest = JSON.parse(data);
        equal(objRequest.method, "lightboard:on");
        rpk.emit("rpc-response", {
          id: objRequest.id,
          err: 0,
        });
      });
      rpk
        .connect()
        .then((device) => device.streamFrame(hexColors))
        .then((data) => {
          ok(!data.err);
          done();
        })
        .catch(done);
    });
  });

  describe("Receive pixel kit data/events", () => {
    it("Trigger correct event on button down", (done) => {
      const rpk = getMockRPK(RPK_PATH);
      const BUTTON_ID = "js-click";
      rpk.once("button-down", (id) => {
        equal(id, BUTTON_ID);
        done();
      });
      rpk
        .connect()
        .then((device) => {
          rpk.lineReader.emit(
            "line",
            `{ "type": "event", "name": "button-down", "detail": { "button-id": "${BUTTON_ID}" } }`
          );
        })
        .catch(done);
    });
    it("Trigger correct event on button up", (done) => {
      const rpk = getMockRPK(RPK_PATH);
      const BUTTON_ID = "js-click";
      rpk.once("button-up", (id) => {
        equal(id, BUTTON_ID);
        done();
      });
      rpk
        .connect()
        .then((device) => {
          rpk.lineReader.emit(
            "line",
            `{ "type": "event", "name": "button-up", "detail": { "button-id": "${BUTTON_ID}" } }`
          );
        })
        .catch(done);
    });
    it("Trigger correct event on mode change", async () => {
      expect.assertions(1);
      const rpk = getMockRPK(RPK_PATH);
      const MODE_ID = "offline-1";
      rpk.once("dial", (id) => {
        assert.equal(id, MODE_ID);
      });
      await rpk.connect();
      rpk.lineReader.emit(
        "line",
        `{ "type": "event", "name": "mode-change", "detail": { "mode-id": "${MODE_ID}" } }`
      );
    });
    it("Trigger correct event on error message", async () => {
      expect.assertions(1);
      const rpk = getMockRPK(RPK_PATH);
      rpk.once("error-message", (error) => {
        equal(error, "Unexpected token b in JSON at position 0");
      });
      await rpk.connect();
      rpk.lineReader.emit("line", `bad json`);
    });
  });
});
