// Transcode one raw clip for the web with macOS's own AVFoundation (no ffmpeg needed).
//   swiftc -O scripts/clip.swift -o <bin>   then   <bin> <in> <out.mp4> <poster.png> [maxSeconds] [longSide]
// - Video only: the audio track is never read (clips play muted; nothing private rides along in the file).
// - No metadata is written (no location, no device), orientation is kept as the track transform.
// - H.264 High, long side <= longSide (default 1080), bitrate from the pixel rate (0.07 bits/pixel, 0.6-2 Mbps),
//   keyframe every 2 s, moov atom first (fast start), trimmed to maxSeconds.
// - Poster: the first frame (orientation applied), written as PNG for the caller to convert to WebP.
// Prints one JSON line: {"duration":…, "width":…, "height":…, "kbps":…} (width/height as displayed).
import AVFoundation
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
guard args.count >= 4 else {
	FileHandle.standardError.write("usage: clip <in> <out.mp4> <poster.png> [maxSeconds] [longSide]\n".data(using: .utf8)!)
	exit(2)
}
let src = URL(fileURLWithPath: args[1])
let out = URL(fileURLWithPath: args[2])
let posterURL = URL(fileURLWithPath: args[3])
let maxSeconds = args.count > 4 ? (Double(args[4]) ?? 10) : 10
let longSide = args.count > 5 ? (Double(args[5]) ?? 1080) : 1080

func fail(_ msg: String, _ code: Int32) -> Never {
	FileHandle.standardError.write((msg + "\n").data(using: .utf8)!)
	exit(code)
}
func even(_ v: Double) -> Int { max(2, Int((v / 2).rounded()) * 2) }

let asset = AVURLAsset(url: src)
guard let track = try await asset.loadTracks(withMediaType: .video).first else { fail("no video track in \(src.lastPathComponent)", 3) }
let duration = try await asset.load(.duration)
let seconds = min(duration.seconds, maxSeconds)
let natural = try await track.load(.naturalSize) // encoded orientation; the transform rotates it for display
let transform = try await track.load(.preferredTransform)
let fps = Double(try await track.load(.nominalFrameRate)) > 0 ? Double(try await track.load(.nominalFrameRate)) : 30

let scale = min(1, longSide / max(natural.width, natural.height))
let w = even(natural.width * scale)
let h = even(natural.height * scale)
let bitrate = Int(min(2_000_000, max(600_000, Double(w * h) * min(fps, 30) * 0.07)))

// Reader: decoded frames from the video track only.
let reader = try AVAssetReader(asset: asset)
reader.timeRange = CMTimeRange(start: .zero, duration: CMTime(seconds: seconds, preferredTimescale: 600))
let readerOut = AVAssetReaderTrackOutput(track: track, outputSettings: [
	kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange,
])
readerOut.alwaysCopiesSampleData = false
guard reader.canAdd(readerOut) else { fail("cannot read video", 4) }
reader.add(readerOut)

// Writer: H.264 at the target size and bitrate, no metadata, fast start.
try? FileManager.default.removeItem(at: out)
let writer = try AVAssetWriter(outputURL: out, fileType: .mp4)
writer.shouldOptimizeForNetworkUse = true
writer.metadata = []
let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
	AVVideoCodecKey: AVVideoCodecType.h264,
	AVVideoWidthKey: w,
	AVVideoHeightKey: h,
	AVVideoScalingModeKey: AVVideoScalingModeResizeAspectFill,
	AVVideoCompressionPropertiesKey: [
		AVVideoAverageBitRateKey: bitrate,
		AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
		AVVideoMaxKeyFrameIntervalDurationKey: 2,
		AVVideoAllowFrameReorderingKey: true,
		AVVideoExpectedSourceFrameRateKey: min(fps, 60),
	] as [String: Any],
])
input.transform = transform
input.expectsMediaDataInRealTime = false
guard writer.canAdd(input) else { fail("cannot write video", 5) }
writer.add(input)

guard reader.startReading() else { fail("read failed: \(reader.error?.localizedDescription ?? "?")", 6) }
writer.startWriting()
writer.startSession(atSourceTime: .zero)

let queue = DispatchQueue(label: "clip")
await withCheckedContinuation { (done: CheckedContinuation<Void, Never>) in
	input.requestMediaDataWhenReady(on: queue) {
		while input.isReadyForMoreMediaData {
			if let buffer = readerOut.copyNextSampleBuffer() {
				input.append(buffer)
			} else {
				input.markAsFinished()
				done.resume()
				return
			}
		}
	}
}
await writer.finishWriting()
guard writer.status == .completed else { fail("write failed: \(writer.error?.localizedDescription ?? "?")", 7) }

// Poster: first frame, upright.
let gen = AVAssetImageGenerator(asset: asset)
gen.appliesPreferredTrackTransform = true
gen.requestedTimeToleranceBefore = .zero
gen.requestedTimeToleranceAfter = CMTime(seconds: 0.1, preferredTimescale: 600)
let (image, _) = try await gen.image(at: CMTime(seconds: min(0.05, seconds / 2), preferredTimescale: 600))
guard let dest = CGImageDestinationCreateWithURL(posterURL as CFURL, UTType.png.identifier as CFString, 1, nil) else { fail("could not write poster", 8) }
CGImageDestinationAddImage(dest, image, nil)
guard CGImageDestinationFinalize(dest) else { fail("could not write poster", 8) }

let shown = CGSize(width: w, height: h).applying(transform)
print("{\"duration\": \(String(format: "%.2f", seconds)), \"width\": \(Int(abs(shown.width))), \"height\": \(Int(abs(shown.height))), \"kbps\": \(bitrate / 1000)}")
