// Transcode one raw clip for the web with macOS's own AVFoundation (no ffmpeg needed).
//   swiftc -O scripts/clip.swift -o <bin>   then   <bin> <in> <out.mp4> <poster.png> [maxSeconds] [longSide] [start]
// - Video only: the audio track is never read (clips play muted; nothing private rides along in the file).
// - No metadata is written (no location, no device), orientation is kept as the track transform.
// - H.264 High, long side <= longSide (default 1080), bitrate from the pixel rate (0.07 bits/pixel, 0.6-2 Mbps),
//   keyframe every 2 s, moov atom first (fast start), the maxSeconds from `start` (default 0), retimed to 0.
// - Poster: the first frame (orientation applied), written as PNG for the caller to convert to WebP.
// - Still mode: pass "-" as <out.mp4> to write only the frame at `start`, full size, as the PNG (no video).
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
let startArg = args.count > 6 ? max(0, Double(args[6]) ?? 0) : 0
let stillOnly = args[2] == "-"

func fail(_ msg: String, _ code: Int32) -> Never {
	FileHandle.standardError.write((msg + "\n").data(using: .utf8)!)
	exit(code)
}
func even(_ v: Double) -> Int { max(2, Int((v / 2).rounded()) * 2) }
func writePNG(_ image: CGImage, _ url: URL) {
	guard let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil) else { fail("could not write poster", 8) }
	CGImageDestinationAddImage(dest, image, nil)
	guard CGImageDestinationFinalize(dest) else { fail("could not write poster", 8) }
}

let asset = AVURLAsset(url: src)
guard let track = try await asset.loadTracks(withMediaType: .video).first else { fail("no video track in \(src.lastPathComponent)", 3) }
let duration = try await asset.load(.duration)
guard startArg < duration.seconds else { fail("start \(startArg)s is past the end (\(String(format: "%.2f", duration.seconds))s)", 9) }
let startTime = CMTime(seconds: startArg, preferredTimescale: 600)
let seconds = min(duration.seconds - startArg, maxSeconds)
let natural = try await track.load(.naturalSize) // encoded orientation; the transform rotates it for display
let transform = try await track.load(.preferredTransform)
let fps = Double(try await track.load(.nominalFrameRate)) > 0 ? Double(try await track.load(.nominalFrameRate)) : 30

let gen = AVAssetImageGenerator(asset: asset)
gen.appliesPreferredTrackTransform = true
gen.requestedTimeToleranceBefore = .zero
gen.requestedTimeToleranceAfter = CMTime(seconds: 0.1, preferredTimescale: 600)

if stillOnly {
	// One frame at `start`, full size and upright, for the caller to treat as a photo.
	let (image, _) = try await gen.image(at: startTime)
	writePNG(image, posterURL)
	print("{\"duration\": 0, \"width\": \(image.width), \"height\": \(image.height), \"kbps\": 0}")
	exit(0)
}

let scale = min(1, longSide / max(natural.width, natural.height))
let w = even(natural.width * scale)
let h = even(natural.height * scale)
let bitrate = Int(min(2_000_000, max(600_000, Double(w * h) * min(fps, 30) * 0.07)))

// Reader: decoded frames from the video track only.
let reader = try AVAssetReader(asset: asset)
reader.timeRange = CMTimeRange(start: startTime, duration: CMTime(seconds: seconds, preferredTimescale: 600))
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

// Frames keep their source times; shift them so the output starts at 0 (no edit list for players to honour).
func shifted(_ buffer: CMSampleBuffer) -> CMSampleBuffer? {
	if startArg == 0 { return buffer }
	var count: CMItemCount = 0
	CMSampleBufferGetSampleTimingInfoArray(buffer, entryCount: 0, arrayToFill: nil, entriesNeededOut: &count)
	var timing = [CMSampleTimingInfo](repeating: CMSampleTimingInfo(), count: count)
	CMSampleBufferGetSampleTimingInfoArray(buffer, entryCount: count, arrayToFill: &timing, entriesNeededOut: &count)
	for i in 0..<count {
		timing[i].presentationTimeStamp = CMTimeSubtract(timing[i].presentationTimeStamp, startTime)
		if timing[i].decodeTimeStamp.isValid { timing[i].decodeTimeStamp = CMTimeSubtract(timing[i].decodeTimeStamp, startTime) }
	}
	var out: CMSampleBuffer?
	CMSampleBufferCreateCopyWithNewTiming(allocator: nil, sampleBuffer: buffer, sampleTimingEntryCount: count, sampleTimingArray: &timing, sampleBufferOut: &out)
	return out
}

let queue = DispatchQueue(label: "clip")
await withCheckedContinuation { (done: CheckedContinuation<Void, Never>) in
	input.requestMediaDataWhenReady(on: queue) {
		while input.isReadyForMoreMediaData {
			if let buffer = readerOut.copyNextSampleBuffer() {
				// Skip any frame the reader hands back from just before the start.
				if CMTimeCompare(CMSampleBufferGetPresentationTimeStamp(buffer), startTime) < 0 { continue }
				if let b = shifted(buffer) { input.append(b) }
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

// Poster: the clip's first frame, upright.
let (image, _) = try await gen.image(at: CMTime(seconds: startArg + min(0.05, seconds / 2), preferredTimescale: 600))
writePNG(image, posterURL)

let shown = CGSize(width: w, height: h).applying(transform)
print("{\"duration\": \(String(format: "%.2f", seconds)), \"width\": \(Int(abs(shown.width))), \"height\": \(Int(abs(shown.height))), \"kbps\": \(bitrate / 1000)}")
