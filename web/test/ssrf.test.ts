import assert from "node:assert/strict";
import test from "node:test";
import { assertPublicUrl, fetchPublicText, isPrivateIp } from "../lib/ssrf";

test("isPrivateIp covers loopback, RFC1918, and mapped IPv6", () => {
  for (const ip of [
    "127.0.0.1",
    "127.0.0.2",
    "127.255.255.255",
    "0.0.0.0",
    "0.0.0.1",
    "10.1.2.3",
    "192.168.1.1",
    "172.16.0.1",
    "172.31.255.1",
    "169.254.169.254",
    "100.64.0.1",
    "::1",
    "::ffff:127.0.0.2",
    "::ffff:7f00:2",
    "fe80::1",
    "fc00::1",
    "fd12:3456::1",
  ]) {
    assert.equal(isPrivateIp(ip), true, ip);
  }
  for (const ip of ["1.1.1.1", "8.8.8.8", "172.32.0.1", "11.0.0.1"]) {
    assert.equal(isPrivateIp(ip), false, ip);
  }
});

test("assertPublicUrl rejects loopback and private literals", async () => {
  await assert.rejects(() => assertPublicUrl("http://127.0.0.2/secret"), /public address/);
  await assert.rejects(() => assertPublicUrl("http://127.0.0.1:3000/"), /public address/);
  await assert.rejects(() => assertPublicUrl("http://localhost/"), /not allowed/);
  await assert.rejects(() => assertPublicUrl("http://2130706433/"), /public address/);
  await assert.rejects(() => assertPublicUrl("http://[::1]/"), /public address/);
  await assert.rejects(() => assertPublicUrl("http://[::ffff:127.0.0.2]/"), /public address/);
  await assert.rejects(() => assertPublicUrl("http://169.254.169.254/latest/meta-data/"), /public address/);
  await assert.rejects(() => assertPublicUrl("file:///etc/passwd"), /http\(s\)/);
});

test("fetchPublicText does not request private hosts", async () => {
  await assert.rejects(() => fetchPublicText("http://127.0.0.2:9/"), /public address/);
});
