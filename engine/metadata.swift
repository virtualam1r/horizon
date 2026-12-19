// ImageIO reads capture time and GPS before any format conversion.
// The only stdout consumer is the local matching script.
import Foundation
import ImageIO

struct Input: Decodable {
    let file: String
    let jpeg: String?
    let skipUnreadable: Bool?
}
struct Reading: Encodable {
    var size: [Int]?
    var when: String?
    var point: [Double]?
}
func read(_ input: Input) throws -> Reading {
    let url = URL(fileURLWithPath: input.file)
    guard let src = CGImageSourceCreateWithURL(url as CFURL, nil),
          let props = CGImageSourceCopyPropertiesAtIndex(src, 0, nil) as? [String: Any]
    else { throw CocoaError(.fileReadCorruptFile) }
    var info = Reading()
    if let w = props[kCGImagePropertyPixelWidth as String] as? Int,
       let h = props[kCGImagePropertyPixelHeight as String] as? Int {
        info.size = [w, h]
    }
    if let exif = props[kCGImagePropertyExifDictionary as String] as? [String: Any] {
        info.when = exif[kCGImagePropertyExifDateTimeOriginal as String] as? String
    }
    if let gps = props[kCGImagePropertyGPSDictionary as String] as? [String: Any],
       let lat = gps[kCGImagePropertyGPSLatitude as String] as? Double,
       let lon = gps[kCGImagePropertyGPSLongitude as String] as? Double,
       let ns = gps[kCGImagePropertyGPSLatitudeRef as String] as? String,
       let ew = gps[kCGImagePropertyGPSLongitudeRef as String] as? String,
       ["N","S"].contains(ns), ["E","W"].contains(ew), abs(lat) <= 90, abs(lon) <= 180 {
        info.point = [abs(lat) * (ns == "S" ? -1 : 1), abs(lon) * (ew == "W" ? -1 : 1)]
    }
    if let name = input.jpeg {
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: 4096
        ]
        guard let image = CGImageSourceCreateThumbnailAtIndex(src, 0, options as CFDictionary),
              let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath:name) as CFURL, "public.jpeg" as CFString, 1, nil)
        else { return info }
        CGImageDestinationAddImage(dest, image, [kCGImageDestinationLossyCompressionQuality: 0.97] as CFDictionary)
        _ = CGImageDestinationFinalize(dest)
    }
    return info
}
do {
    let requests = try JSONDecoder().decode([Input].self, from: FileHandle.standardInput.readDataToEndOfFile())
    var results = [Reading]()
    for (n, input) in requests.enumerated() {
        do { results.append(try autoreleasepool { try read(input) }) }
        catch {
            if input.skipUnreadable == true { results.append(Reading()); continue }
            FileHandle.standardError.write(Data("Cannot read photo #\(n+1). Export it as a JPEG copy and retry.\n".utf8))
            exit(1)
        }
    }
    FileHandle.standardOutput.write(try JSONEncoder().encode(results))
} catch {
    FileHandle.standardError.write(Data("Unable to read local photo request.\n".utf8))
    exit(1)
}
