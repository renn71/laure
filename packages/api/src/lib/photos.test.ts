import assert from "node:assert/strict";
import { test } from "node:test";
import { decodePhoto, MAX_PHOTO_BYTES, photoPath } from "./photos.js";

const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(32)]);

test("reconoce el tipo por el contenido, con o sin prefijo data:", () => {
  assert.equal(decodePhoto(jpeg.toString("base64")).mimeType, "image/jpeg");
  assert.equal(decodePhoto(`data:image/png;base64,${jpeg.toString("base64")}`).ext, "jpg");
});

test("rechaza lo que no es imagen o pesa demasiado", () => {
  assert.throws(() => decodePhoto(Buffer.from("<svg onload=alert(1)></svg>").toString("base64")), /JPG, PNG o WEBP/);
  assert.throws(() => decodePhoto(Buffer.concat([jpeg, Buffer.alloc(MAX_PHOTO_BYTES)]).toString("base64")), /3 MB/);
});

test("un nombre con rutas no sale de la carpeta", () => {
  assert.ok(!photoPath("../../etc", "../../passwd").includes(".."));
});
