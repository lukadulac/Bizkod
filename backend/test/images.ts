import sharp from 'sharp';

/** A real JPEG with EXIF data, including GPS coordinates, for upload tests. */
export function jpegWithGps(width = 2400, height = 1200): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: { r: 200, g: 120, b: 40 } } })
    .jpeg()
    .withExif({
      IFD0: { Copyright: 'home-address-secret', Make: 'TestCam' },
      IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '41/1 24/1 0/1', GPSLongitudeRef: 'E', GPSLongitude: '2/1 10/1 0/1' },
    })
    .toBuffer();
}

export function png(width = 100, height = 100): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 4, background: '#2E3A2F' } }).png().toBuffer();
}
