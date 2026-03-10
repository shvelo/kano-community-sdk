import { WebSocketServer, WebSocket } from "ws";
import { SerialPort } from "serialport";
import { RetailPixelKit } from "../../communitysdk.js";
import { afterEach } from "vitest";

vi.mock(import("serialport"), async (importActual) => ({
  SerialPort: (await importActual()).SerialPortMock,
}));

const RPK_PATH = "RPK_PATH";
const RPK_IP = "127.0.0.1";
const getMockWSServer = () => {
  const wss = new WebSocketServer({ port: 9998 });
  return wss;
};
const getMockRPK = (path, ip) => {
  SerialPort.binding.createPort(path, {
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
    afterEach(() => SerialPort.binding.reset());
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
      assert.ok(device instanceof RetailPixelKit);
      assert.ok(device.port.isOpen);
      assert.equal(device.port.path, RPK_PATH);
    });
    it("Should resolve promise websocket connection is stablished", async () => {
      const rpk = getMockRPK(null, RPK_IP);
      const wss = getMockWSServer();
      const device = await rpk.connect();
      assert.ok(device instanceof RetailPixelKit);
      assert.equal(device.ip, RPK_IP);
      assert.equal(device.ws.readyState, WebSocket.OPEN);
      wss.close();
    });
    it("Should prefer serial connection over websocket", async () => {
      const rpk = getMockRPK(RPK_PATH, RPK_IP);
      const device = await rpk.connect();
      assert.ok(device instanceof RetailPixelKit);
      assert.ok(device.port.isOpen);
      assert.equal(device.port.path, RPK_PATH);
      assert.ok(!device.ip);
      assert.ok(!device.ws);
    });
  });

  describe("Send pixel kit data", () => {
    afterEach(() => SerialPort.binding.reset());
    it("Should get battery status", async () => {
      const rpk = getMockRPK(RPK_PATH);
      rpk.once("rpc-request", (data) => {
        const objRequest = JSON.parse(data);
        assert.equal(objRequest.method, "battery-status");
        rpk.emit("rpc-response", {
          id: objRequest.id,
          err: 0,
          value: {
            status: "Discharging",
            percent: "60",
          },
        });
      });
      const device = await rpk.connect();
      const data = await device.getBatteryStatus();
      assert.ok(!data.err);
      assert.ok(data.value.status);
      assert.ok(data.value.percent);
    });
    it("Should get wifi status", async () => {
      const rpk = getMockRPK(RPK_PATH);
      rpk.once("rpc-request", (data) => {
        const objRequest = JSON.parse(data);
        assert.equal(objRequest.method, "wifi-status");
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
      const device = await rpk.connect();
      const data = await device.getWifiStatus();
      assert.ok(!data.err);
      assert.notEqual(data.value.ssid, undefined);
      assert.ok(data.value.mac_address);
      assert.ok(data.value.ip);
      assert.ok(data.value.port);
      assert.ok(data.value.netmask);
      assert.ok(data.value.gateway);
      assert.notEqual(data.value.connected, undefined);
    });
    it("Should get list of available wifi networks", async () => {
      const rpk = getMockRPK(RPK_PATH);
      rpk.once("rpc-request", (data) => {
        const objRequest = JSON.parse(data);
        assert.equal(objRequest.method, "wifi-scan");
        rpk.emit("rpc-response", {
          id: objRequest.id,
          err: 0,
          value: [{ ssid: "NETWORK", signal: 77, security: 3 }],
        });
      });
      const device = await rpk.connect();
      const data = await device.scanWifi();
      assert.ok(!data.err);
      assert.ok(data.value instanceof Array);
    });
    it("Should connect to wifi network", async () => {
      const rpk = getMockRPK(RPK_PATH);
      rpk.once("rpc-request", (data) => {
        const objRequest = JSON.parse(data);
        assert.equal(objRequest.method, "wifi-connect");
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
      const device = await rpk.connect();
      const data = await device.connectToWifi("NETWORK", "PASSWORD");
      assert.ok(!data.err);
      assert.equal(data.value.ssid, "NETWORK");
      assert.ok(data.value.mac_address);
      assert.ok(data.value.ip);
      assert.ok(data.value.port);
      assert.ok(data.value.netmask);
      assert.ok(data.value.gateway);
      assert.ok(data.value.connected);
    });
    it("Should get an error when failing to connect to wifi", async () => {
      const rpk = getMockRPK(RPK_PATH);
      rpk.once("rpc-request", (data) => {
        const objRequest = JSON.parse(data);
        assert.equal(objRequest.method, "wifi-connect");
        rpk.emit("rpc-response", {
          id: objRequest.id,
          err: 5,
          value: null,
        });
      });
      const device = await rpk.connect();
      await expect(() =>
        device.connectToWifi("NETWORK", "BAD_PASSWORD")
      ).rejects.toThrow("5");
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
      assert.equal(result, expectedResult);
    });
    it("Should stream framebuffer", async () => {
      const rpk = getMockRPK(RPK_PATH);
      const hexColors = [];
      for (let i = 0; i < 128; i++) {
        hexColors.push("#FFFFFF");
      }
      rpk.once("rpc-request", (data) => {
        const objRequest = JSON.parse(data);
        assert.equal(objRequest.method, "lightboard:on");
        rpk.emit("rpc-response", {
          id: objRequest.id,
          err: 0,
        });
      });
      const device = await rpk.connect();
      const data = await device.streamFrame(hexColors);
      assert.ok(!data.err);
    });
  });

  describe("Receive pixel kit data/events", () => {
    afterEach(() => SerialPort.binding.reset());
    it("Trigger correct event on button down", async () => {
      const rpk = getMockRPK(RPK_PATH);
      const BUTTON_ID = "js-click";
      const promise = new Promise((resolve) =>
        rpk.once("button-down", (id) => {
          assert.equal(id, BUTTON_ID);
          resolve();
        })
      );
      await rpk.connect();
      rpk.lineReader.emit(
        "line",
        `{ "type": "event", "name": "button-down", "detail": { "button-id": "${BUTTON_ID}" } }`
      );
      await promise;
    });
    it("Trigger correct event on button up", async () => {
      const rpk = getMockRPK(RPK_PATH);
      const BUTTON_ID = "js-click";
      const promise = new Promise((resolve) =>
        rpk.once("button-up", (id) => {
          assert.equal(id, BUTTON_ID);
          resolve();
        })
      );
      await rpk.connect();
      rpk.lineReader.emit(
        "line",
        `{ "type": "event", "name": "button-up", "detail": { "button-id": "${BUTTON_ID}" } }`
      );
      await promise;
    });
    it("Trigger correct event on mode change", async () => {
      const rpk = getMockRPK(RPK_PATH);
      const MODE_ID = "offline-1";

      const promise = new Promise((resolve) =>
        rpk.once("dial", (id) => {
          assert.equal(id, MODE_ID);
          resolve();
        })
      );
      await rpk.connect();
      rpk.lineReader.emit(
        "line",
        `{ "type": "event", "name": "mode-change", "detail": { "mode-id": "${MODE_ID}" } }`
      );
      await promise;
    });
    it("Trigger correct event on error message", async () => {
      expect.assertions(1);
      const rpk = getMockRPK(RPK_PATH);
      rpk.once("error-message", (error) => {
        expect(error).toMatch(/Unexpected token/);
      });
      await rpk.connect();
      rpk.lineReader.emit("line", `bad json`);
    });
  });
});
