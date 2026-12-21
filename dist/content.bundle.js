(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __esm = (fn, res) => function __init() {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  };
  var __commonJS = (cb, mod) => function __require() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));

  // src/content/recorder.js
  var Recorder;
  var init_recorder = __esm({
    "src/content/recorder.js"() {
      Recorder = class {
        constructor() {
          this.audioContext = null;
          this.mediaStreamSource = null;
          this.recorder = null;
          this.mediaRecorder = null;
          this.recordedChunks = [];
          this.audioBuffers = [];
          this.stream = null;
          this.startTime = 0;
          this.pausedTime = 0;
          this.pauseStartTime = 0;
          this.timerInterval = null;
          this.onTimerUpdate = null;
          this.isPaused = false;
          this.activeFormat = "wav";
          this.activeMimeType = "audio/wav";
        }
        async start(onTimerUpdate) {
          this.onTimerUpdate = onTimerUpdate;
          this.audioBuffers = [];
          this.recordedChunks = [];
          this.pausedTime = 0;
          this.isPaused = false;
          try {
            const result = await chrome.storage.local.get(["settings"]);
            const settings = result.settings || {};
            const audioSettings = {
              format: "wav",
              sampleRate: 44100,
              bufferSize: 4096,
              ...settings.audio || {}
            };
            console.log("Audio settings:", audioSettings);
            this.stream = await navigator.mediaDevices.getUserMedia({
              audio: {
                sampleRate: audioSettings.sampleRate,
                echoCancellation: true,
                noiseSuppression: true
              }
            });
            const requestedFormat = audioSettings.format || "wav";
            if (requestedFormat === "m4a" || requestedFormat === "webm") {
              const mimeCandidates = requestedFormat === "m4a" ? ["audio/mp4;codecs=mp4a.40.2", "audio/mp4", "audio/aac"] : ["audio/webm;codecs=opus", "audio/webm"];
              const supportedMime = mimeCandidates.find((m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m));
              if (supportedMime) {
                this.activeFormat = requestedFormat;
                this.activeMimeType = requestedFormat === "m4a" ? "audio/mp4" : "audio/webm";
                this.mediaRecorder = new MediaRecorder(this.stream, {
                  mimeType: supportedMime,
                  audioBitsPerSecond: 128e3
                });
                this.mediaRecorder.ondataavailable = (e) => {
                  if (e.data && e.data.size > 0) {
                    this.recordedChunks.push(e.data);
                  }
                };
                this.mediaRecorder.start(500);
                this.startTime = Date.now();
                this.startTimer();
                console.log(`${this.activeFormat.toUpperCase()} Recording started (${supportedMime})`);
                return true;
              }
              console.warn(`Audio format "${requestedFormat}" not supported by MediaRecorder, falling back to lossless WAV`);
            }
            this.activeFormat = "wav";
            this.activeMimeType = "audio/wav";
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)({
              sampleRate: audioSettings.sampleRate
            });
            this.mediaStreamSource = this.audioContext.createMediaStreamSource(this.stream);
            this.recorder = this.audioContext.createScriptProcessor(
              audioSettings.bufferSize,
              1,
              // inputChannels
              1
              // outputChannels
            );
            this.recorder.onaudioprocess = (e) => {
              if (!this.isPaused) {
                const input = e.inputBuffer.getChannelData(0);
                this.audioBuffers.push(new Float32Array(input));
              }
            };
            this.mediaStreamSource.connect(this.recorder);
            this.recorder.connect(this.audioContext.destination);
            this.startTime = Date.now();
            this.startTimer();
            console.log(`WAV Recording started: ${audioSettings.sampleRate}Hz, buffer ${audioSettings.bufferSize}`);
            return true;
          } catch (error) {
            console.error("Error starting recording:", error);
            alert("Could not access microphone. Please check permissions.");
            return false;
          }
        }
        /**
         * Pause the recording
         */
        pause() {
          if (this.isPaused) return false;
          if (this.mediaRecorder) {
            if (this.mediaRecorder.state !== "recording") return false;
            this.mediaRecorder.pause();
          } else if (!this.recorder) {
            return false;
          }
          this.isPaused = true;
          this.pauseStartTime = Date.now();
          console.log("Recording paused");
          return true;
        }
        /**
         * Resume the recording after pause
         */
        resume() {
          if (!this.isPaused) return false;
          if (this.mediaRecorder) {
            if (this.mediaRecorder.state !== "paused") return false;
            this.mediaRecorder.resume();
          } else if (!this.recorder) {
            return false;
          }
          this.isPaused = false;
          this.pausedTime += Date.now() - this.pauseStartTime;
          console.log("Recording resumed");
          return true;
        }
        /**
         * Check if recording is currently paused
         */
        get paused() {
          return this.isPaused;
        }
        stop() {
          return new Promise(async (resolve) => {
            if (this.mediaRecorder) {
              if (this.isPaused) {
                this.pausedTime += Date.now() - this.pauseStartTime;
              }
              this.stopTimer();
              const format = this.activeFormat || "m4a";
              const mimeType = this.activeMimeType || "audio/mp4";
              this.mediaRecorder.onstop = () => {
                if (this.stream) {
                  this.stream.getTracks().forEach((track) => track.stop());
                  this.stream = null;
                }
                const blob2 = new Blob(this.recordedChunks, { type: mimeType });
                const totalElapsed2 = Date.now() - this.startTime;
                const actualDuration2 = totalElapsed2 - this.pausedTime;
                this.mediaRecorder = null;
                this.recordedChunks = [];
                this.isPaused = false;
                console.log(`Recording stopped, ${format.toUpperCase()} blob size:`, blob2.size);
                resolve({
                  blob: blob2,
                  duration: actualDuration2,
                  format,
                  mimeType
                });
              };
              if (this.mediaRecorder.state === "recording" || this.mediaRecorder.state === "paused") {
                this.mediaRecorder.stop();
              } else {
                this.mediaRecorder.onstop();
              }
              return;
            }
            if (!this.recorder || !this.audioContext) {
              resolve(null);
              return;
            }
            if (this.isPaused) {
              this.pausedTime += Date.now() - this.pauseStartTime;
            }
            this.recorder.disconnect();
            this.mediaStreamSource.disconnect();
            this.stopTimer();
            this.stream.getTracks().forEach((track) => track.stop());
            this.stream = null;
            const blob = this.exportWAV(this.audioBuffers, this.audioContext.sampleRate);
            const totalElapsed = Date.now() - this.startTime;
            const actualDuration = totalElapsed - this.pausedTime;
            if (this.audioContext.state !== "closed") {
              await this.audioContext.close();
            }
            this.recorder = null;
            this.audioContext = null;
            this.isPaused = false;
            console.log("Recording stopped, WAV blob size:", blob.size);
            console.log(`Total time: ${totalElapsed}ms, Paused: ${this.pausedTime}ms, Actual: ${actualDuration}ms`);
            resolve({
              blob,
              duration: actualDuration,
              format: "wav",
              mimeType: "audio/wav"
            });
          });
        }
        startTimer() {
          this.stopTimer();
          this.timerInterval = setInterval(() => {
            let elapsed;
            if (this.isPaused) {
              elapsed = this.pauseStartTime - this.startTime - this.pausedTime;
            } else {
              elapsed = Date.now() - this.startTime - this.pausedTime;
            }
            const seconds = Math.floor(elapsed / 1e3);
            const m = Math.floor(seconds / 60).toString().padStart(2, "0");
            const s = (seconds % 60).toString().padStart(2, "0");
            if (this.onTimerUpdate) this.onTimerUpdate(`${m}:${s}`);
          }, 1e3);
        }
        stopTimer() {
          if (this.timerInterval) {
            clearInterval(this.timerInterval);
            this.timerInterval = null;
          }
        }
        // --- WAV Encoding Helpers ---
        mergeBuffers(buffers, length) {
          const result = new Float32Array(length);
          let offset = 0;
          for (const buffer of buffers) {
            result.set(buffer, offset);
            offset += buffer.length;
          }
          return result;
        }
        exportWAV(buffers, sampleRate) {
          const totalLength = buffers.reduce((acc, b) => acc + b.length, 0);
          const mergedBuffers = this.mergeBuffers(buffers, totalLength);
          const buffer = new ArrayBuffer(44 + mergedBuffers.length * 2);
          const view = new DataView(buffer);
          this.writeString(view, 0, "RIFF");
          view.setUint32(4, 36 + mergedBuffers.length * 2, true);
          this.writeString(view, 8, "WAVE");
          this.writeString(view, 12, "fmt ");
          view.setUint32(16, 16, true);
          view.setUint16(20, 1, true);
          view.setUint16(22, 1, true);
          view.setUint32(24, sampleRate, true);
          view.setUint32(28, sampleRate * 2, true);
          view.setUint16(32, 2, true);
          view.setUint16(34, 16, true);
          this.writeString(view, 36, "data");
          view.setUint32(40, mergedBuffers.length * 2, true);
          this.floatTo16BitPCM(view, 44, mergedBuffers);
          return new Blob([view], { type: "audio/wav" });
        }
        writeString(view, offset, string) {
          for (let i = 0; i < string.length; i++) {
            view.setUint8(offset + i, string.charCodeAt(i));
          }
        }
        floatTo16BitPCM(output, offset, input) {
          for (let i = 0; i < input.length; i++, offset += 2) {
            let s = Math.max(-1, Math.min(1, input[i]));
            s = s < 0 ? s * 32768 : s * 32767;
            output.setInt16(offset, s, true);
          }
        }
      };
    }
  });

  // node_modules/fix-webm-duration/fix-webm-duration.js
  var require_fix_webm_duration = __commonJS({
    "node_modules/fix-webm-duration/fix-webm-duration.js"(exports, module) {
      (function(name, definition) {
        if (typeof define === "function" && define.amd) {
          define(definition);
        } else if (typeof module !== "undefined" && module.exports) {
          module.exports = definition();
        } else {
          window.ysFixWebmDuration = definition();
        }
      })("fix-webm-duration", function() {
        var sections = {
          172351395: { name: "EBML", type: "Container" },
          646: { name: "EBMLVersion", type: "Uint" },
          759: { name: "EBMLReadVersion", type: "Uint" },
          754: { name: "EBMLMaxIDLength", type: "Uint" },
          755: { name: "EBMLMaxSizeLength", type: "Uint" },
          642: { name: "DocType", type: "String" },
          647: { name: "DocTypeVersion", type: "Uint" },
          645: { name: "DocTypeReadVersion", type: "Uint" },
          108: { name: "Void", type: "Binary" },
          63: { name: "CRC-32", type: "Binary" },
          190023271: { name: "SignatureSlot", type: "Container" },
          16010: { name: "SignatureAlgo", type: "Uint" },
          16026: { name: "SignatureHash", type: "Uint" },
          16037: { name: "SignaturePublicKey", type: "Binary" },
          16053: { name: "Signature", type: "Binary" },
          15963: { name: "SignatureElements", type: "Container" },
          15995: { name: "SignatureElementList", type: "Container" },
          9522: { name: "SignedElement", type: "Binary" },
          139690087: { name: "Segment", type: "Container" },
          21863284: { name: "SeekHead", type: "Container" },
          3515: { name: "Seek", type: "Container" },
          5035: { name: "SeekID", type: "Binary" },
          5036: { name: "SeekPosition", type: "Uint" },
          88713574: { name: "Info", type: "Container" },
          13220: { name: "SegmentUID", type: "Binary" },
          13188: { name: "SegmentFilename", type: "String" },
          1882403: { name: "PrevUID", type: "Binary" },
          1868715: { name: "PrevFilename", type: "String" },
          2013475: { name: "NextUID", type: "Binary" },
          1999803: { name: "NextFilename", type: "String" },
          1092: { name: "SegmentFamily", type: "Binary" },
          10532: { name: "ChapterTranslate", type: "Container" },
          10748: { name: "ChapterTranslateEditionUID", type: "Uint" },
          10687: { name: "ChapterTranslateCodec", type: "Uint" },
          10661: { name: "ChapterTranslateID", type: "Binary" },
          710577: { name: "TimecodeScale", type: "Uint" },
          1161: { name: "Duration", type: "Float" },
          1121: { name: "DateUTC", type: "Date" },
          15273: { name: "Title", type: "String" },
          3456: { name: "MuxingApp", type: "String" },
          5953: { name: "WritingApp", type: "String" },
          // 0xf43b675: { name: 'Cluster', type: 'Container' },
          103: { name: "Timecode", type: "Uint" },
          6228: { name: "SilentTracks", type: "Container" },
          6359: { name: "SilentTrackNumber", type: "Uint" },
          39: { name: "Position", type: "Uint" },
          43: { name: "PrevSize", type: "Uint" },
          35: { name: "SimpleBlock", type: "Binary" },
          32: { name: "BlockGroup", type: "Container" },
          33: { name: "Block", type: "Binary" },
          34: { name: "BlockVirtual", type: "Binary" },
          13729: { name: "BlockAdditions", type: "Container" },
          38: { name: "BlockMore", type: "Container" },
          110: { name: "BlockAddID", type: "Uint" },
          37: { name: "BlockAdditional", type: "Binary" },
          27: { name: "BlockDuration", type: "Uint" },
          122: { name: "ReferencePriority", type: "Uint" },
          123: { name: "ReferenceBlock", type: "Int" },
          125: { name: "ReferenceVirtual", type: "Int" },
          36: { name: "CodecState", type: "Binary" },
          13730: { name: "DiscardPadding", type: "Int" },
          14: { name: "Slices", type: "Container" },
          104: { name: "TimeSlice", type: "Container" },
          76: { name: "LaceNumber", type: "Uint" },
          77: { name: "FrameNumber", type: "Uint" },
          75: { name: "BlockAdditionID", type: "Uint" },
          78: { name: "Delay", type: "Uint" },
          79: { name: "SliceDuration", type: "Uint" },
          72: { name: "ReferenceFrame", type: "Container" },
          73: { name: "ReferenceOffset", type: "Uint" },
          74: { name: "ReferenceTimeCode", type: "Uint" },
          47: { name: "EncryptedBlock", type: "Binary" },
          106212971: { name: "Tracks", type: "Container" },
          46: { name: "TrackEntry", type: "Container" },
          87: { name: "TrackNumber", type: "Uint" },
          13253: { name: "TrackUID", type: "Uint" },
          3: { name: "TrackType", type: "Uint" },
          57: { name: "FlagEnabled", type: "Uint" },
          8: { name: "FlagDefault", type: "Uint" },
          5546: { name: "FlagForced", type: "Uint" },
          28: { name: "FlagLacing", type: "Uint" },
          11751: { name: "MinCache", type: "Uint" },
          11768: { name: "MaxCache", type: "Uint" },
          254851: { name: "DefaultDuration", type: "Uint" },
          216698: { name: "DefaultDecodedFieldDuration", type: "Uint" },
          209231: { name: "TrackTimecodeScale", type: "Float" },
          4991: { name: "TrackOffset", type: "Int" },
          5614: { name: "MaxBlockAdditionID", type: "Uint" },
          4974: { name: "Name", type: "String" },
          177564: { name: "Language", type: "String" },
          6: { name: "CodecID", type: "String" },
          9122: { name: "CodecPrivate", type: "Binary" },
          362120: { name: "CodecName", type: "String" },
          13382: { name: "AttachmentLink", type: "Uint" },
          1742487: { name: "CodecSettings", type: "String" },
          1785920: { name: "CodecInfoURL", type: "String" },
          438848: { name: "CodecDownloadURL", type: "String" },
          42: { name: "CodecDecodeAll", type: "Uint" },
          12203: { name: "TrackOverlay", type: "Uint" },
          5802: { name: "CodecDelay", type: "Uint" },
          5819: { name: "SeekPreRoll", type: "Uint" },
          9764: { name: "TrackTranslate", type: "Container" },
          9980: { name: "TrackTranslateEditionUID", type: "Uint" },
          9919: { name: "TrackTranslateCodec", type: "Uint" },
          9893: { name: "TrackTranslateTrackID", type: "Binary" },
          96: { name: "Video", type: "Container" },
          26: { name: "FlagInterlaced", type: "Uint" },
          5048: { name: "StereoMode", type: "Uint" },
          5056: { name: "AlphaMode", type: "Uint" },
          5049: { name: "OldStereoMode", type: "Uint" },
          48: { name: "PixelWidth", type: "Uint" },
          58: { name: "PixelHeight", type: "Uint" },
          5290: { name: "PixelCropBottom", type: "Uint" },
          5307: { name: "PixelCropTop", type: "Uint" },
          5324: { name: "PixelCropLeft", type: "Uint" },
          5341: { name: "PixelCropRight", type: "Uint" },
          5296: { name: "DisplayWidth", type: "Uint" },
          5306: { name: "DisplayHeight", type: "Uint" },
          5298: { name: "DisplayUnit", type: "Uint" },
          5299: { name: "AspectRatioType", type: "Uint" },
          963876: { name: "ColourSpace", type: "Binary" },
          1029411: { name: "GammaValue", type: "Float" },
          230371: { name: "FrameRate", type: "Float" },
          97: { name: "Audio", type: "Container" },
          53: { name: "SamplingFrequency", type: "Float" },
          14517: { name: "OutputSamplingFrequency", type: "Float" },
          31: { name: "Channels", type: "Uint" },
          15739: { name: "ChannelPositions", type: "Binary" },
          8804: { name: "BitDepth", type: "Uint" },
          98: { name: "TrackOperation", type: "Container" },
          99: { name: "TrackCombinePlanes", type: "Container" },
          100: { name: "TrackPlane", type: "Container" },
          101: { name: "TrackPlaneUID", type: "Uint" },
          102: { name: "TrackPlaneType", type: "Uint" },
          105: { name: "TrackJoinBlocks", type: "Container" },
          109: { name: "TrackJoinUID", type: "Uint" },
          64: { name: "TrickTrackUID", type: "Uint" },
          65: { name: "TrickTrackSegmentUID", type: "Binary" },
          70: { name: "TrickTrackFlag", type: "Uint" },
          71: { name: "TrickMasterTrackUID", type: "Uint" },
          68: { name: "TrickMasterTrackSegmentUID", type: "Binary" },
          11648: { name: "ContentEncodings", type: "Container" },
          8768: { name: "ContentEncoding", type: "Container" },
          4145: { name: "ContentEncodingOrder", type: "Uint" },
          4146: { name: "ContentEncodingScope", type: "Uint" },
          4147: { name: "ContentEncodingType", type: "Uint" },
          4148: { name: "ContentCompression", type: "Container" },
          596: { name: "ContentCompAlgo", type: "Uint" },
          597: { name: "ContentCompSettings", type: "Binary" },
          4149: { name: "ContentEncryption", type: "Container" },
          2017: { name: "ContentEncAlgo", type: "Uint" },
          2018: { name: "ContentEncKeyID", type: "Binary" },
          2019: { name: "ContentSignature", type: "Binary" },
          2020: { name: "ContentSigKeyID", type: "Binary" },
          2021: { name: "ContentSigAlgo", type: "Uint" },
          2022: { name: "ContentSigHashAlgo", type: "Uint" },
          206814059: { name: "Cues", type: "Container" },
          59: { name: "CuePoint", type: "Container" },
          51: { name: "CueTime", type: "Uint" },
          55: { name: "CueTrackPositions", type: "Container" },
          119: { name: "CueTrack", type: "Uint" },
          113: { name: "CueClusterPosition", type: "Uint" },
          112: { name: "CueRelativePosition", type: "Uint" },
          50: { name: "CueDuration", type: "Uint" },
          4984: { name: "CueBlockNumber", type: "Uint" },
          106: { name: "CueCodecState", type: "Uint" },
          91: { name: "CueReference", type: "Container" },
          22: { name: "CueRefTime", type: "Uint" },
          23: { name: "CueRefCluster", type: "Uint" },
          4959: { name: "CueRefNumber", type: "Uint" },
          107: { name: "CueRefCodecState", type: "Uint" },
          155296873: { name: "Attachments", type: "Container" },
          8615: { name: "AttachedFile", type: "Container" },
          1662: { name: "FileDescription", type: "String" },
          1646: { name: "FileName", type: "String" },
          1632: { name: "FileMimeType", type: "String" },
          1628: { name: "FileData", type: "Binary" },
          1710: { name: "FileUID", type: "Uint" },
          1653: { name: "FileReferral", type: "Binary" },
          1633: { name: "FileUsedStartTime", type: "Uint" },
          1634: { name: "FileUsedEndTime", type: "Uint" },
          4433776: { name: "Chapters", type: "Container" },
          1465: { name: "EditionEntry", type: "Container" },
          1468: { name: "EditionUID", type: "Uint" },
          1469: { name: "EditionFlagHidden", type: "Uint" },
          1499: { name: "EditionFlagDefault", type: "Uint" },
          1501: { name: "EditionFlagOrdered", type: "Uint" },
          54: { name: "ChapterAtom", type: "Container" },
          13252: { name: "ChapterUID", type: "Uint" },
          5716: { name: "ChapterStringUID", type: "String" },
          17: { name: "ChapterTimeStart", type: "Uint" },
          18: { name: "ChapterTimeEnd", type: "Uint" },
          24: { name: "ChapterFlagHidden", type: "Uint" },
          1432: { name: "ChapterFlagEnabled", type: "Uint" },
          11879: { name: "ChapterSegmentUID", type: "Binary" },
          11964: { name: "ChapterSegmentEditionUID", type: "Uint" },
          9155: { name: "ChapterPhysicalEquiv", type: "Uint" },
          15: { name: "ChapterTrack", type: "Container" },
          9: { name: "ChapterTrackNumber", type: "Uint" },
          0: { name: "ChapterDisplay", type: "Container" },
          5: { name: "ChapString", type: "String" },
          892: { name: "ChapLanguage", type: "String" },
          894: { name: "ChapCountry", type: "String" },
          10564: { name: "ChapProcess", type: "Container" },
          10581: { name: "ChapProcessCodecID", type: "Uint" },
          1293: { name: "ChapProcessPrivate", type: "Binary" },
          10513: { name: "ChapProcessCommand", type: "Container" },
          10530: { name: "ChapProcessTime", type: "Uint" },
          10547: { name: "ChapProcessData", type: "Binary" },
          39109479: { name: "Tags", type: "Container" },
          13171: { name: "Tag", type: "Container" },
          9152: { name: "Targets", type: "Container" },
          10442: { name: "TargetTypeValue", type: "Uint" },
          9162: { name: "TargetType", type: "String" },
          9157: { name: "TagTrackUID", type: "Uint" },
          9161: { name: "TagEditionUID", type: "Uint" },
          9156: { name: "TagChapterUID", type: "Uint" },
          9158: { name: "TagAttachmentUID", type: "Uint" },
          10184: { name: "SimpleTag", type: "Container" },
          1443: { name: "TagName", type: "String" },
          1146: { name: "TagLanguage", type: "String" },
          1156: { name: "TagDefault", type: "Uint" },
          1159: { name: "TagString", type: "String" },
          1157: { name: "TagBinary", type: "Binary" }
        };
        function doInherit(newClass, baseClass) {
          newClass.prototype = Object.create(baseClass.prototype);
          newClass.prototype.constructor = newClass;
        }
        function WebmBase(name, type) {
          this.name = name || "Unknown";
          this.type = type || "Unknown";
        }
        WebmBase.prototype.updateBySource = function() {
        };
        WebmBase.prototype.setSource = function(source) {
          this.source = source;
          this.updateBySource();
        };
        WebmBase.prototype.updateByData = function() {
        };
        WebmBase.prototype.setData = function(data) {
          this.data = data;
          this.updateByData();
        };
        function WebmUint(name, type) {
          WebmBase.call(this, name, type || "Uint");
        }
        doInherit(WebmUint, WebmBase);
        function padHex(hex) {
          return hex.length % 2 === 1 ? "0" + hex : hex;
        }
        WebmUint.prototype.updateBySource = function() {
          this.data = "";
          for (var i = 0; i < this.source.length; i++) {
            var hex = this.source[i].toString(16);
            this.data += padHex(hex);
          }
        };
        WebmUint.prototype.updateByData = function() {
          var length = this.data.length / 2;
          this.source = new Uint8Array(length);
          for (var i = 0; i < length; i++) {
            var hex = this.data.substr(i * 2, 2);
            this.source[i] = parseInt(hex, 16);
          }
        };
        WebmUint.prototype.getValue = function() {
          return parseInt(this.data, 16);
        };
        WebmUint.prototype.setValue = function(value) {
          this.setData(padHex(value.toString(16)));
        };
        function WebmFloat(name, type) {
          WebmBase.call(this, name, type || "Float");
        }
        doInherit(WebmFloat, WebmBase);
        WebmFloat.prototype.getFloatArrayType = function() {
          return this.source && this.source.length === 4 ? Float32Array : Float64Array;
        };
        WebmFloat.prototype.updateBySource = function() {
          var byteArray = this.source.reverse();
          var floatArrayType = this.getFloatArrayType();
          var floatArray = new floatArrayType(byteArray.buffer);
          this.data = floatArray[0];
        };
        WebmFloat.prototype.updateByData = function() {
          var floatArrayType = this.getFloatArrayType();
          var floatArray = new floatArrayType([this.data]);
          var byteArray = new Uint8Array(floatArray.buffer);
          this.source = byteArray.reverse();
        };
        WebmFloat.prototype.getValue = function() {
          return this.data;
        };
        WebmFloat.prototype.setValue = function(value) {
          this.setData(value);
        };
        function WebmContainer(name, type) {
          WebmBase.call(this, name, type || "Container");
        }
        doInherit(WebmContainer, WebmBase);
        WebmContainer.prototype.readByte = function() {
          return this.source[this.offset++];
        };
        WebmContainer.prototype.readUint = function() {
          var firstByte = this.readByte();
          var bytes = 8 - firstByte.toString(2).length;
          var value = firstByte - (1 << 7 - bytes);
          for (var i = 0; i < bytes; i++) {
            value *= 256;
            value += this.readByte();
          }
          return value;
        };
        WebmContainer.prototype.updateBySource = function() {
          this.data = [];
          for (this.offset = 0; this.offset < this.source.length; this.offset = end) {
            var id = this.readUint();
            var len = this.readUint();
            var end = Math.min(this.offset + len, this.source.length);
            var data = this.source.slice(this.offset, end);
            var info = sections[id] || { name: "Unknown", type: "Unknown" };
            var ctr = WebmBase;
            switch (info.type) {
              case "Container":
                ctr = WebmContainer;
                break;
              case "Uint":
                ctr = WebmUint;
                break;
              case "Float":
                ctr = WebmFloat;
                break;
            }
            var section = new ctr(info.name, info.type);
            section.setSource(data);
            this.data.push({
              id,
              idHex: id.toString(16),
              data: section
            });
          }
        };
        WebmContainer.prototype.writeUint = function(x, draft) {
          for (var bytes = 1, flag = 128; x >= flag && bytes < 8; bytes++, flag *= 128) {
          }
          if (!draft) {
            var value = flag + x;
            for (var i = bytes - 1; i >= 0; i--) {
              var c = value % 256;
              this.source[this.offset + i] = c;
              value = (value - c) / 256;
            }
          }
          this.offset += bytes;
        };
        WebmContainer.prototype.writeSections = function(draft) {
          this.offset = 0;
          for (var i = 0; i < this.data.length; i++) {
            var section = this.data[i], content = section.data.source, contentLength = content.length;
            this.writeUint(section.id, draft);
            this.writeUint(contentLength, draft);
            if (!draft) {
              this.source.set(content, this.offset);
            }
            this.offset += contentLength;
          }
          return this.offset;
        };
        WebmContainer.prototype.updateByData = function() {
          var length = this.writeSections("draft");
          this.source = new Uint8Array(length);
          this.writeSections();
        };
        WebmContainer.prototype.getSectionById = function(id) {
          for (var i = 0; i < this.data.length; i++) {
            var section = this.data[i];
            if (section.id === id) {
              return section.data;
            }
          }
          return null;
        };
        function WebmFile(source) {
          WebmContainer.call(this, "File", "File");
          this.setSource(source);
        }
        doInherit(WebmFile, WebmContainer);
        WebmFile.prototype.fixDuration = function(duration, options) {
          var logger = options && options.logger;
          if (logger === void 0) {
            logger = function(message) {
              console.log(message);
            };
          } else if (!logger) {
            logger = function() {
            };
          }
          var segmentSection = this.getSectionById(139690087);
          if (!segmentSection) {
            logger("[fix-webm-duration] Segment section is missing");
            return false;
          }
          var infoSection = segmentSection.getSectionById(88713574);
          if (!infoSection) {
            logger("[fix-webm-duration] Info section is missing");
            return false;
          }
          var timeScaleSection = infoSection.getSectionById(710577);
          if (!timeScaleSection) {
            logger("[fix-webm-duration] TimecodeScale section is missing");
            return false;
          }
          var durationSection = infoSection.getSectionById(1161);
          if (durationSection) {
            if (durationSection.getValue() <= 0) {
              logger(`[fix-webm-duration] Duration section is present, but the value is ${durationSection.getValue()}`);
              durationSection.setValue(duration);
            } else {
              logger(`[fix-webm-duration] Duration section is present, and the value is ${durationSection.getValue()}`);
              return false;
            }
          } else {
            logger("[fix-webm-duration] Duration section is missing");
            durationSection = new WebmFloat("Duration", "Float");
            durationSection.setValue(duration);
            infoSection.data.push({
              id: 1161,
              data: durationSection
            });
          }
          timeScaleSection.setValue(1e6);
          infoSection.updateByData();
          segmentSection.updateByData();
          this.updateByData();
          return true;
        };
        WebmFile.prototype.toBlob = function(mimeType) {
          return new Blob([this.source.buffer], { type: mimeType || "video/webm" });
        };
        function fixWebmDuration2(blob, duration, callback, options) {
          if (typeof callback === "object") {
            options = callback;
            callback = void 0;
          }
          if (!callback) {
            return new Promise(function(resolve) {
              fixWebmDuration2(blob, duration, resolve, options);
            });
          }
          try {
            var reader = new FileReader();
            reader.onloadend = function() {
              try {
                var file = new WebmFile(new Uint8Array(reader.result));
                if (file.fixDuration(duration, options)) {
                  blob = file.toBlob(blob.type);
                }
              } catch (ex) {
              }
              callback(blob);
            };
            reader.readAsArrayBuffer(blob);
          } catch (ex) {
            callback(blob);
          }
        }
        fixWebmDuration2.default = fixWebmDuration2;
        return fixWebmDuration2;
      });
    }
  });

  // src/content/screen-recorder.js
  var import_fix_webm_duration, ScreenRecorder;
  var init_screen_recorder = __esm({
    "src/content/screen-recorder.js"() {
      import_fix_webm_duration = __toESM(require_fix_webm_duration());
      ScreenRecorder = class {
        constructor(platform = "chatgpt") {
          this.mediaRecorder = null;
          this.recordedChunks = [];
          this.stream = null;
          this.startTime = 0;
          this.timerInterval = null;
          this.onTimerUpdate = null;
          this.platform = platform;
          this.micStream = null;
          this.micGainNode = null;
          this.audioContext = null;
          this.isMicMuted = false;
          this.onMicStateChange = null;
          this.onExternalStop = null;
          this.isPaused = false;
        }
        async start(onTimerUpdate, onMicStateChange) {
          this.onTimerUpdate = onTimerUpdate;
          this.onMicStateChange = onMicStateChange;
          this.recordedChunks = [];
          this.isMicMuted = false;
          this.isPaused = false;
          try {
            const result = await chrome.storage.local.get(["settings"]);
            const settings = result.settings || {};
            const videoSettings = {
              codec: "mp4",
              resolution: "1080p",
              bitrate: 4e3,
              fps: 60,
              timeslice: 1e3,
              ...settings.video || {}
            };
            const audioSettings = {
              systemAudioEnabled: true,
              // Default: record system audio
              ...settings.audio || {}
            };
            console.log("Video settings:", videoSettings);
            console.log("Audio settings:", audioSettings);
            const resolutionPresets = {
              "2160p": { width: 3840, height: 2160 },
              // 4K Ultra HD
              "1440p": { width: 2560, height: 1440 },
              // 2K Quad HD
              "1080p": { width: 1920, height: 1080 },
              // Full HD
              "720p": { width: 1280, height: 720 },
              // HD
              "480p": { width: 854, height: 480 }
              // SD
            };
            const resolution = resolutionPresets[videoSettings.resolution] || resolutionPresets["1080p"];
            const displayMediaOptions = {
              video: {
                displaySurface: "monitor",
                logicalSurface: true,
                cursor: "always",
                width: { ideal: resolution.width },
                height: { ideal: resolution.height },
                frameRate: { ideal: videoSettings.fps, max: 120 }
              },
              audio: audioSettings.systemAudioEnabled ? {
                // Chrome 105+ supports systemAudio hint
                // This tells the browser to show the "Share system audio" option
                suppressLocalAudioPlayback: false
              } : false,
              // Chrome 105+: Hint to include system audio in the sharing dialog
              systemAudio: audioSettings.systemAudioEnabled ? "include" : "exclude",
              // Prefer current tab for easier audio capture
              preferCurrentTab: false,
              // Allow user to select any surface
              selfBrowserSurface: "include",
              surfaceSwitching: "include",
              monitorTypeSurfaces: "include"
            };
            console.log("getDisplayMedia options:", displayMediaOptions);
            this.stream = await navigator.mediaDevices.getDisplayMedia(displayMediaOptions);
            try {
              this.micStream = await navigator.mediaDevices.getUserMedia({
                audio: {
                  echoCancellation: true,
                  noiseSuppression: true,
                  sampleRate: 44100
                }
              });
            } catch (micError) {
              console.warn("Could not access microphone:", micError);
            }
            this.audioContext = new AudioContext();
            const audioDestination = this.audioContext.createMediaStreamDestination();
            const screenAudioTracks = this.stream.getAudioTracks();
            console.log(`Screen capture audio tracks: ${screenAudioTracks.length}`);
            if (audioSettings.systemAudioEnabled) {
              if (screenAudioTracks.length > 0) {
                const screenAudioTrack = screenAudioTracks[0];
                const screenSource = this.audioContext.createMediaStreamSource(
                  new MediaStream([screenAudioTrack])
                );
                screenSource.connect(audioDestination);
                console.log("\u2705 System audio: ENABLED and connected");
                console.log(`   Track label: ${screenAudioTrack.label}`);
              } else {
                console.warn("\u26A0\uFE0F System audio was requested but not available!");
                console.warn("   Make sure to check 'Share audio' in the screen sharing dialog");
                console.warn("   Note: Audio sharing only works when sharing a tab or entire screen, not a window");
              }
            } else {
              console.log("\u2139\uFE0F System audio: DISABLED by user setting");
            }
            if (this.micStream) {
              const micAudioTrack = this.micStream.getAudioTracks()[0];
              if (micAudioTrack) {
                const micSource = this.audioContext.createMediaStreamSource(
                  new MediaStream([micAudioTrack])
                );
                this.micGainNode = this.audioContext.createGain();
                this.micGainNode.gain.value = 1;
                micSource.connect(this.micGainNode);
                this.micGainNode.connect(audioDestination);
              }
            }
            const videoTrack = this.stream.getVideoTracks()[0];
            const finalStream = new MediaStream([
              videoTrack,
              ...audioDestination.stream.getAudioTracks()
            ]);
            const codecCandidates = {
              "mp4": [
                "video/mp4;codecs=avc1.64002a,mp4a.40.2",
                "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
                "video/mp4;codecs=avc1,mp4a.40.2",
                "video/mp4;codecs=h264,aac",
                "video/mp4;codecs=avc1,opus",
                "video/mp4"
              ],
              "mp4-vp9": [
                "video/mp4;codecs=vp09.00.10.08,mp4a.40.2",
                "video/mp4;codecs=vp9,mp4a.40.2",
                "video/mp4;codecs=vp9,opus",
                "video/mp4"
              ],
              "vp9": ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp9", "video/webm"],
              "vp8": ["video/webm;codecs=vp8,opus", "video/webm;codecs=vp8", "video/webm"],
              "h264": ["video/webm;codecs=h264,opus", "video/webm;codecs=h264", "video/webm"]
            };
            const preferredList = codecCandidates[videoSettings.codec] || codecCandidates["mp4"];
            let mimeType = preferredList.find((type) => MediaRecorder.isTypeSupported(type));
            if (!mimeType) {
              const fallbackChain = [
                ...codecCandidates["mp4"],
                ...codecCandidates["vp9"],
                ...codecCandidates["vp8"]
              ];
              mimeType = fallbackChain.find((type) => MediaRecorder.isTypeSupported(type)) || "video/webm";
              console.warn(`Requested format/codec "${videoSettings.codec}" not supported, falling back to: ${mimeType}`);
            }
            this.activeMimeType = mimeType;
            this.activeFormat = mimeType.startsWith("video/mp4") ? "mp4" : "webm";
            const options = {
              mimeType,
              videoBitsPerSecond: videoSettings.bitrate * 1e3,
              audioBitsPerSecond: 128e3
            };
            console.log(`Using format: ${this.activeFormat.toUpperCase()} (${mimeType}), bitrate: ${videoSettings.bitrate} kbps`);
            this.mediaRecorder = new MediaRecorder(finalStream, options);
            this.mediaRecorder.ondataavailable = (event) => {
              if (event.data && event.data.size > 0) {
                this.recordedChunks.push(event.data);
              }
            };
            this.mediaRecorder.start(videoSettings.timeslice);
            this.startTime = Date.now();
            this.pausedDuration = 0;
            this.pauseStartTime = 0;
            this.startTimer();
            this.stream.getVideoTracks()[0].onended = async () => {
              console.log("Screen sharing stopped by user via browser controls");
              if (this.mediaRecorder && (this.mediaRecorder.state === "recording" || this.mediaRecorder.state === "paused")) {
                const result2 = await this.stop();
                if (this.onExternalStop && result2) {
                  this.onExternalStop(result2);
                }
              }
            };
            console.log(`Screen recording started for ${this.platform}`);
            console.log(`Settings: ${videoSettings.resolution} @ ${videoSettings.fps}fps, timeslice: ${videoSettings.timeslice}ms`);
            console.log(`Microphone: ${this.micStream ? "enabled" : "disabled"}`);
            return true;
          } catch (error) {
            console.error("Error starting screen recording:", error);
            if (error.name !== "NotAllowedError") {
              alert("Could not start screen recording. Please check permissions.");
            }
            return false;
          }
        }
        /**
         * Pause the screen recording
         */
        pause() {
          console.log("ScreenRecorder.pause() called");
          if (!this.mediaRecorder) {
            console.log("  FAILED: mediaRecorder is null");
            return false;
          }
          if (this.mediaRecorder.state !== "recording") {
            console.log("  FAILED: mediaRecorder.state is not 'recording', it's:", this.mediaRecorder.state);
            return false;
          }
          this.mediaRecorder.pause();
          this.isPaused = true;
          this.pauseStartTime = Date.now();
          this.stopTimer();
          console.log("  SUCCESS: Screen recording paused");
          return true;
        }
        /**
         * Resume the screen recording
         */
        resume() {
          console.log("ScreenRecorder.resume() called");
          if (!this.mediaRecorder) {
            console.log("  FAILED: mediaRecorder is null");
            return false;
          }
          if (this.mediaRecorder.state !== "paused") {
            console.log("  FAILED: mediaRecorder.state is not 'paused', it's:", this.mediaRecorder.state);
            return false;
          }
          if (this.pauseStartTime > 0) {
            this.pausedDuration += Date.now() - this.pauseStartTime;
            console.log("  Total paused duration so far:", this.pausedDuration, "ms");
          }
          this.mediaRecorder.resume();
          this.isPaused = false;
          this.pauseStartTime = 0;
          this.startTimer();
          console.log("  SUCCESS: Screen recording resumed");
          return true;
        }
        /**
         * Check if recording is paused
         */
        get paused() {
          return this.isPaused || false;
        }
        /**
         * Mute the microphone (audio from screen will still be recorded)
         */
        muteMic() {
          if (!this.micGainNode || this.isMicMuted) return false;
          this.micGainNode.gain.value = 0;
          this.isMicMuted = true;
          if (this.onMicStateChange) {
            this.onMicStateChange(true);
          }
          console.log("Microphone muted");
          return true;
        }
        /**
         * Unmute the microphone
         */
        unmuteMic() {
          if (!this.micGainNode || !this.isMicMuted) return false;
          this.micGainNode.gain.value = 1;
          this.isMicMuted = false;
          if (this.onMicStateChange) {
            this.onMicStateChange(false);
          }
          console.log("Microphone unmuted");
          return true;
        }
        /**
         * Toggle microphone mute state
         * @returns {boolean} New mute state (true = muted, false = unmuted)
         */
        toggleMic() {
          if (this.isMicMuted) {
            this.unmuteMic();
            return false;
          } else {
            this.muteMic();
            return true;
          }
        }
        /**
         * Check if microphone is currently muted
         */
        get micMuted() {
          return this.isMicMuted;
        }
        /**
         * Check if microphone is available
         */
        get hasMic() {
          return this.micStream !== null && this.micGainNode !== null;
        }
        stop() {
          return new Promise((resolve) => {
            if (!this.mediaRecorder) {
              resolve(null);
              return;
            }
            this.stopTimer();
            if (this.isPaused && this.pauseStartTime > 0) {
              this.pausedDuration += Date.now() - this.pauseStartTime;
            }
            this.mediaRecorder.onstop = async () => {
              if (this.stream) {
                this.stream.getTracks().forEach((track) => track.stop());
                this.stream = null;
              }
              if (this.micStream) {
                this.micStream.getTracks().forEach((track) => track.stop());
                this.micStream = null;
              }
              if (this.audioContext) {
                this.audioContext.close();
                this.audioContext = null;
              }
              this.micGainNode = null;
              this.isMicMuted = false;
              this.isPaused = false;
              const captureThumbnail = (blob) => {
                return new Promise((resolve2) => {
                  const url = URL.createObjectURL(blob);
                  const video = document.createElement("video");
                  video.src = url;
                  video.crossOrigin = "anonymous";
                  video.muted = true;
                  video.onloadeddata = () => {
                    video.currentTime = 0.5;
                  };
                  video.onseeked = () => {
                    const canvas = document.createElement("canvas");
                    canvas.width = video.videoWidth / 4;
                    canvas.height = video.videoHeight / 4;
                    const ctx = canvas.getContext("2d");
                    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                    const dataUrl = canvas.toDataURL("image/jpeg", 0.6);
                    URL.revokeObjectURL(url);
                    resolve2(dataUrl);
                  };
                  video.onerror = () => {
                    URL.revokeObjectURL(url);
                    resolve2(null);
                  };
                  video.load();
                });
              };
              const format = this.activeFormat || "mp4";
              const containerMime = format === "mp4" ? "video/mp4" : "video/webm";
              const rawBlob = new Blob(this.recordedChunks, { type: containerMime });
              const totalDuration = Date.now() - this.startTime;
              const actualDuration = totalDuration - (this.pausedDuration || 0);
              console.log(`Raw ${format.toUpperCase()} size: ${(rawBlob.size / 1024 / 1024).toFixed(2)} MB`);
              let finalBlob = rawBlob;
              if (format === "webm") {
                try {
                  console.log("Fixing WebM duration metadata...");
                  const patched = await (0, import_fix_webm_duration.default)(rawBlob, actualDuration);
                  finalBlob = new Blob([patched], { type: containerMime });
                  console.log("WebM duration fixed successfully!");
                } catch (e) {
                  console.warn("Could not fix WebM duration:", e);
                  finalBlob = rawBlob;
                }
              }
              console.log(`Final ${format.toUpperCase()} size: ${(finalBlob.size / 1024 / 1024).toFixed(2)} MB`);
              const thumbnail = await captureThumbnail(finalBlob);
              this.mediaRecorder = null;
              this.recordedChunks = [];
              this.pausedDuration = 0;
              this.pauseStartTime = 0;
              resolve({
                blob: finalBlob,
                thumbnail,
                duration: actualDuration,
                format,
                mimeType: containerMime
              });
            };
            if (this.mediaRecorder.state === "recording" || this.mediaRecorder.state === "paused") {
              this.mediaRecorder.stop();
            } else {
              const format = this.activeFormat || "mp4";
              const containerMime = format === "mp4" ? "video/mp4" : "video/webm";
              const blob = new Blob(this.recordedChunks, { type: containerMime });
              this.mediaRecorder = null;
              this.recordedChunks = [];
              this.isPaused = false;
              resolve({
                blob,
                duration: Date.now() - this.startTime,
                format,
                mimeType: containerMime
              });
            }
          });
        }
        startTimer() {
          this.stopTimer();
          this.timerInterval = setInterval(() => {
            const elapsed = Date.now() - this.startTime - (this.pausedDuration || 0);
            const seconds = Math.floor(elapsed / 1e3);
            const m = Math.floor(seconds / 60).toString().padStart(2, "0");
            const s = (seconds % 60).toString().padStart(2, "0");
            if (this.onTimerUpdate) this.onTimerUpdate(`${m}:${s}`);
          }, 1e3);
        }
        stopTimer() {
          if (this.timerInterval) {
            clearInterval(this.timerInterval);
            this.timerInterval = null;
          }
        }
      };
    }
  });

  // src/content/injector.js
  var Injector;
  var init_injector = __esm({
    "src/content/injector.js"() {
      Injector = class {
        constructor(recorder, screenRecorder, handleUpload, handleVideoUpload) {
          this.recorder = recorder;
          this.screenRecorder = screenRecorder;
          this.handleUpload = handleUpload;
          this.handleVideoUpload = handleVideoUpload;
          this.uiStyle = "aesthetic";
          this.button = null;
          this.screenButton = null;
          this.pauseButton = null;
          this.audioModule = null;
          this.screenModule = null;
          this.isRecording = false;
          this.isRecordingPaused = false;
          this.isScreenRecording = false;
          this.isScreenPaused = false;
          this.isMicMuted = false;
          this.audioRecordingStartUrl = null;
          this.videoRecordingStartUrl = null;
          this.waveformInterval = null;
          this.notificationTimeout = null;
          this.notificationClosingTimeout = null;
          this.icons = {
            mic: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>`,
            micMuted: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="1" y1="1" x2="23" y2="23"></line><path d="M9 10v2a3 3 0 0 0 3 3v0"></path><path d="M15 10.34V4a3 3 0 0 0-5.94-.6"></path><path d="M17 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>`,
            screen: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>`,
            pause: `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect></svg>`,
            play: `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"></path></svg>`,
            stop: `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="4" width="16" height="16" rx="2"></rect></svg>`,
            loading: `<svg class="thoughtful-spin" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="2" x2="12" y2="6"></line><line x1="12" y1="18" x2="12" y2="22"></line><line x1="4.93" y1="4.93" x2="7.76" y2="7.76"></line><line x1="16.24" y1="16.24" x2="19.07" y2="19.07"></line><line x1="2" y1="12" x2="6" y2="12"></line><line x1="18" y1="12" x2="22" y2="12"></line><line x1="4.93" y1="19.07" x2="7.76" y2="16.24"></line><line x1="16.24" y1="7.76" x2="19.07" y2="4.93"></line></svg>`,
            dot: `<span class="record-dot"></span>`,
            none: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line></svg>`
          };
        }
        // ========== Simple UI Button Creation ==========
        createButton() {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.id = "thoughtful-voice-btn";
          btn.innerHTML = "\u{1F399}\uFE0F";
          btn.className = "ai-voice-btn";
          btn.title = "Record audio";
          btn.onclick = async (e) => {
            e.stopPropagation();
            if (this.isScreenRecording) {
              this.toggleMicDuringScreenRecording();
              return;
            }
            if (this.isRecording) {
              await this.stopRecording();
            } else {
              const startUrl = await this.startRecording();
              this.audioRecordingStartUrl = startUrl;
            }
          };
          this.button = btn;
          return btn;
        }
        createScreenRecordButton() {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.id = "ai-screen-recorder-btn";
          btn.innerHTML = "\u{1F4FA}";
          btn.className = "ai-voice-btn";
          btn.title = "Record screen";
          btn.onclick = async (e) => {
            e.stopPropagation();
            if (this.isScreenRecording) {
              await this.stopScreenRecording();
            } else {
              const startUrl = await this.startScreenRecording();
              this.videoRecordingStartUrl = startUrl;
            }
          };
          this.screenButton = btn;
          return btn;
        }
        createPauseButton() {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.id = "ai-pause-btn";
          btn.innerHTML = this.icons.pause;
          btn.className = "ai-voice-btn pause-btn";
          btn.title = "Pause";
          btn.classList.add("hidden");
          btn.onclick = (e) => {
            e.stopPropagation();
            if (this.isRecording) {
              this.toggleRecordingPause();
            } else if (this.isScreenRecording) {
              this.toggleScreenPause();
            }
          };
          this.pauseButton = btn;
          return btn;
        }
        // ========== Aesthetic UI Module Creation ==========
        createAudioModule() {
          const module = document.createElement("div");
          module.id = "aesthetic-audio-module";
          module.className = "aesthetic-module audio-module idle";
          module.innerHTML = `
            <div class="audio-main">
                <div class="reel-chassis">
                    <div class="reel-housing">
                        <div class="tape-mechanism">
                            <div class="bearing-ruby"></div>
                        </div>
                    </div>
                    <div class="pause-overlay">
                        <div class="pause-text"></div>
                    </div>
                </div>
            </div>
            <div class="audio-sidecar">
                <div class="led-timer">00:00</div>
                <div class="waveform-v12">
                    <div class="wave-bar-v12"></div>
                    <div class="wave-bar-v12"></div>
                    <div class="wave-bar-v12"></div>
                    <div class="wave-bar-v12"></div>
                    <div class="wave-bar-v12"></div>
                    <div class="wave-bar-v12"></div>
                    <div class="wave-bar-v12"></div>
                    <div class="wave-bar-v12"></div>
                    <div class="wave-bar-v12"></div>
                </div>
                <div class="action-ctrl pause-btn-aesthetic">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>
                    </svg>
                </div>
            </div>
        `;
          const audioMain = module.querySelector(".audio-main");
          audioMain.onclick = async (e) => {
            e.stopPropagation();
            if (this.isScreenRecording) {
              this.toggleMicDuringScreenRecording();
              return;
            }
            if (this.isRecording) {
              await this.stopRecording();
            } else {
              const startUrl = await this.startRecording();
              this.audioRecordingStartUrl = startUrl;
            }
          };
          const pauseBtn = module.querySelector(".pause-btn-aesthetic");
          pauseBtn.onclick = (e) => {
            e.stopPropagation();
            this.toggleRecordingPause();
          };
          this.audioModule = module;
          return module;
        }
        createScreenModule() {
          const module = document.createElement("div");
          module.id = "aesthetic-screen-module";
          module.className = "aesthetic-module screen-module idle";
          module.innerHTML = `
            <div class="screen-main">
                <div class="antenna-system">
                    <div class="antenna left"></div>
                    <div class="antenna right"></div>
                </div>
                <div class="monitor-chassis">
                    <div class="crt-glass">
                        <div class="grid-system">
                            <div class="grid-sweep"></div>
                            <div class="grid-markers"></div>
                        </div>
                        <div class="crt-scanlines"></div>
                        <div class="crt-noise"></div>
                        <div class="viewfinder">
                            <div style="font-size: 7px; color: var(--phosphor-green); font-weight: 700;">
                                <span class="live-dot"></span>LIVE
                            </div>
                            <div style="font-size: 6px; color: #FFF; text-align: right; margin-top: auto; opacity: 0.6;">
                                SYSTEM ACTIVE
                            </div>
                        </div>
                        <div class="pause-overlay">
                            <div class="pause-text"></div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="screen-sidecar">
                <div class="led-timer">00:00</div>
                <div class="action-ctrl mute-btn">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                        <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
                        <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
                    </svg>
                </div>
                <div class="action-ctrl pause-btn-aesthetic">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>
                    </svg>
                </div>
            </div>
        `;
          const screenMain = module.querySelector(".screen-main");
          screenMain.onclick = async (e) => {
            e.stopPropagation();
            if (this.isScreenRecording) {
              await this.stopScreenRecording();
            } else {
              const startUrl = await this.startScreenRecording();
              this.videoRecordingStartUrl = startUrl;
            }
          };
          const muteBtn = module.querySelector(".mute-btn");
          muteBtn.onclick = (e) => {
            e.stopPropagation();
            this.toggleMicDuringScreenRecording();
          };
          const pauseBtn = module.querySelector(".pause-btn-aesthetic");
          pauseBtn.onclick = (e) => {
            e.stopPropagation();
            this.toggleScreenPause();
          };
          this.screenModule = module;
          return module;
        }
        // ========== Audio Recording ==========
        async startRecording() {
          const startUrl = window.location.href;
          const started = await this.recorder.start((time) => {
            if (this.button) {
              this.button.innerHTML = `${this.icons.dot} ${time}`;
            }
            if (this.audioModule) {
              const timer = this.audioModule.querySelector(".led-timer");
              if (timer) timer.textContent = time;
            }
          });
          if (started) {
            this.isRecording = true;
            this.isRecordingPaused = false;
            if (this.button) {
              this.button.classList.add("recording");
              this.button.innerHTML = `${this.icons.dot} 00:00`;
              this.button.title = "Stop recording";
            }
            this.showPauseButton();
            if (this.screenButton) this.screenButton.classList.add("hidden");
            if (this.audioModule) {
              this.audioModule.classList.remove("idle");
              this.audioModule.classList.add("recording");
              this.startWaveformAnimation();
            }
            if (this.screenModule) {
              this.screenModule.classList.add("disabled");
            }
          }
          return startUrl;
        }
        toggleRecordingPause() {
          if (this.isRecordingPaused) {
            const resumed = this.recorder.resume();
            if (resumed) {
              this.isRecordingPaused = false;
              if (this.button) this.button.classList.remove("paused");
              if (this.pauseButton) {
                this.pauseButton.innerHTML = this.icons.pause;
                this.pauseButton.title = "Pause";
              }
              if (this.audioModule) {
                this.audioModule.classList.remove("paused");
                this.updateAestheticPauseIcon("audio", false);
              }
            }
          } else {
            const paused = this.recorder.pause();
            if (paused) {
              this.isRecordingPaused = true;
              if (this.button) this.button.classList.add("paused");
              if (this.pauseButton) {
                this.pauseButton.innerHTML = this.icons.play;
                this.pauseButton.title = "Resume";
              }
              if (this.audioModule) {
                this.audioModule.classList.add("paused");
                this.updateAestheticPauseIcon("audio", true);
              }
            }
          }
        }
        async stopRecording() {
          this.isRecording = false;
          this.isRecordingPaused = false;
          this.stopWaveformAnimation();
          if (this.button) {
            this.button.classList.remove("recording", "paused");
            this.button.innerHTML = this.icons.loading;
            this.button.title = "Processing...";
          }
          this.hidePauseButton();
          if (this.audioModule) {
            this.audioModule.classList.remove("recording", "paused");
            this.audioModule.classList.add("idle");
          }
          if (this.screenModule) {
            this.screenModule.classList.remove("disabled");
          }
          const result = await this.recorder.stop();
          if (this.button) {
            this.button.innerHTML = "\u{1F399}\uFE0F";
            this.button.title = "Record audio";
          }
          if (this.screenButton) this.screenButton.classList.remove("hidden");
          if (this.audioModule) {
            const timer = this.audioModule.querySelector(".led-timer");
            if (timer) timer.textContent = "00:00";
          }
          if (result) {
            console.log("Audio recorded:", result);
            await this.handleUpload(result.blob, result.duration, result.format, result.mimeType);
          }
        }
        // ========== Screen Recording ==========
        async startScreenRecording() {
          const startUrl = window.location.href;
          this.screenRecorder.onExternalStop = async (result) => {
            console.log("External stop detected, processing recording...");
            this.isScreenRecording = false;
            this.isScreenPaused = false;
            this.isMicMuted = false;
            if (this.screenButton) {
              this.screenButton.classList.remove("screen-recording", "paused");
              this.screenButton.innerHTML = this.icons.loading;
              this.screenButton.title = "Processing...";
            }
            this.hidePauseButton();
            this.updateMicButtonState();
            if (this.screenModule) {
              this.screenModule.classList.remove("recording", "paused");
              this.screenModule.classList.add("idle");
            }
            if (this.audioModule) {
              this.audioModule.classList.remove("disabled");
            }
            if (this.screenButton) {
              this.screenButton.innerHTML = "\u{1F4FA}";
              this.screenButton.title = "Record screen";
            }
            if (this.screenModule) {
              const timer = this.screenModule.querySelector(".led-timer");
              if (timer) timer.textContent = "00:00";
            }
            if (result) {
              console.log("Screen recording completed via external stop:", result);
              await this.handleVideoUpload(result);
            }
          };
          const started = await this.screenRecorder.start(
            (time) => {
              if (this.screenButton) {
                this.screenButton.innerHTML = `${this.icons.dot} ${time}`;
              }
              if (this.screenModule) {
                const timer = this.screenModule.querySelector(".led-timer");
                if (timer) timer.textContent = time;
              }
            },
            (isMuted) => {
              this.isMicMuted = isMuted;
              this.updateMicButtonState();
              this.updateAestheticMuteState();
            }
          );
          if (started) {
            this.isScreenRecording = true;
            this.isScreenPaused = false;
            this.isMicMuted = false;
            if (this.screenButton) {
              this.screenButton.classList.add("screen-recording");
              this.screenButton.innerHTML = `${this.icons.dot} 00:00`;
              this.screenButton.title = "Stop recording";
            }
            this.showPauseButton();
            this.updateMicButtonState();
            if (this.screenModule) {
              this.screenModule.classList.remove("idle");
              this.screenModule.classList.add("recording");
            }
            if (this.audioModule) {
              this.audioModule.classList.add("disabled");
            }
            this.updateAestheticMuteState();
          }
          return startUrl;
        }
        toggleScreenPause() {
          console.log("toggleScreenPause called, isScreenPaused:", this.isScreenPaused);
          if (this.isScreenPaused) {
            const resumed = this.screenRecorder.resume();
            console.log("Screen resume result:", resumed);
            if (resumed) {
              this.isScreenPaused = false;
              if (this.screenButton) this.screenButton.classList.remove("paused");
              if (this.pauseButton) {
                this.pauseButton.innerHTML = this.icons.pause;
                this.pauseButton.title = "Pause";
              }
              this.updateMicButtonState();
              if (this.screenModule) {
                this.screenModule.classList.remove("paused");
                this.updateAestheticPauseIcon("screen", false);
              }
            }
          } else {
            const paused = this.screenRecorder.pause();
            console.log("Screen pause result:", paused);
            if (paused) {
              this.isScreenPaused = true;
              if (this.screenButton) this.screenButton.classList.add("paused");
              if (this.pauseButton) {
                this.pauseButton.innerHTML = this.icons.play;
                this.pauseButton.title = "Resume";
              }
              this.updateMicButtonState();
              if (this.screenModule) {
                this.screenModule.classList.add("paused");
                this.updateAestheticPauseIcon("screen", true);
              }
            }
          }
        }
        async stopScreenRecording() {
          this.isScreenRecording = false;
          this.isScreenPaused = false;
          this.isMicMuted = false;
          if (this.screenButton) {
            this.screenButton.classList.remove("screen-recording", "paused");
            this.screenButton.innerHTML = this.icons.loading;
            this.screenButton.title = "Processing...";
          }
          this.hidePauseButton();
          this.updateMicButtonState();
          if (this.screenModule) {
            this.screenModule.classList.remove("recording", "paused");
            this.screenModule.classList.add("idle");
          }
          if (this.audioModule) {
            this.audioModule.classList.remove("disabled");
          }
          const result = await this.screenRecorder.stop();
          if (this.screenButton) {
            this.screenButton.innerHTML = "\u{1F4FA}";
            this.screenButton.title = "Record screen";
          }
          if (this.screenModule) {
            const timer = this.screenModule.querySelector(".led-timer");
            if (timer) timer.textContent = "00:00";
          }
          if (result) {
            console.log("Screen recording completed:", result);
            await this.handleVideoUpload(result);
          }
        }
        // ========== Pause Button Control ==========
        showPauseButton() {
          if (this.pauseButton) {
            this.pauseButton.classList.remove("hidden");
            this.pauseButton.innerHTML = this.icons.pause;
            this.pauseButton.title = "Pause";
          }
        }
        hidePauseButton() {
          if (this.pauseButton) {
            this.pauseButton.classList.add("hidden");
          }
        }
        // ========== Mic Control ==========
        toggleMicDuringScreenRecording() {
          if (!this.isScreenRecording || !this.screenRecorder.hasMic || this.isScreenPaused) return;
          const newMuteState = this.screenRecorder.toggleMic();
          this.isMicMuted = newMuteState;
          this.updateMicButtonState();
          this.updateAestheticMuteState();
        }
        updateMicButtonState() {
          if (!this.button) return;
          if (this.isScreenRecording) {
            this.button.classList.add("mic-control");
            if (this.isScreenPaused) {
              this.button.innerHTML = this.icons.pause;
              this.button.classList.remove("mic-muted", "mic-active", "mic-unavailable");
              this.button.classList.add("mic-paused");
              this.button.title = "Recording paused";
            } else if (this.screenRecorder.hasMic) {
              this.button.classList.remove("mic-paused");
              if (this.isMicMuted) {
                this.button.innerHTML = this.icons.micMuted;
                this.button.classList.add("mic-muted");
                this.button.classList.remove("mic-active");
                this.button.title = "Mic OFF - Click to unmute";
              } else {
                this.button.innerHTML = this.icons.mic;
                this.button.classList.add("mic-active");
                this.button.classList.remove("mic-muted");
                this.button.title = "Mic ON - Click to mute";
              }
            } else {
              this.button.classList.remove("mic-paused");
              this.button.innerHTML = this.icons.none;
              this.button.classList.add("mic-unavailable");
              this.button.title = "No microphone";
            }
          } else {
            this.button.classList.remove("mic-control", "mic-muted", "mic-active", "mic-unavailable", "mic-paused");
            this.button.innerHTML = "\u{1F399}\uFE0F";
            this.button.title = "Record audio";
          }
        }
        // ========== Aesthetic UI Helpers ==========
        updateAestheticPauseIcon(type, isPaused) {
          const module = type === "audio" ? this.audioModule : this.screenModule;
          if (!module) return;
          const pauseBtn = module.querySelector(".pause-btn-aesthetic");
          if (pauseBtn) {
            pauseBtn.innerHTML = isPaused ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>' : '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>';
          }
        }
        updateAestheticMuteState() {
          if (!this.screenModule) return;
          const muteBtn = this.screenModule.querySelector(".mute-btn");
          if (!muteBtn) return;
          if (this.isMicMuted) {
            muteBtn.classList.add("active");
            muteBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <path d="m1 1 22 22M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"></path>
                <path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23M12 19v4M8 23h8"></path>
            </svg>`;
          } else {
            muteBtn.classList.remove("active");
            muteBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
                <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
            </svg>`;
          }
        }
        startWaveformAnimation() {
          if (this.waveformInterval) return;
          this.waveformInterval = setInterval(() => {
            if (!this.audioModule || this.isRecordingPaused) return;
            const bars = this.audioModule.querySelectorAll(".wave-bar-v12");
            bars.forEach((bar, i) => {
              const height = Math.floor(Math.random() * 24) + 2;
              bar.style.height = height + "px";
              const isCenter = i >= 3 && i <= 6;
              bar.style.background = height > 22 ? "var(--active-orange)" : isCenter ? "#444" : "#777";
            });
          }, 100);
        }
        stopWaveformAnimation() {
          if (this.waveformInterval) {
            clearInterval(this.waveformInterval);
            this.waveformInterval = null;
          }
          if (this.audioModule) {
            const bars = this.audioModule.querySelectorAll(".wave-bar-v12");
            bars.forEach((bar) => {
              bar.style.height = "4px";
              bar.style.background = "#555";
            });
          }
        }
        // ========== Injection ==========
        async inject(targetSpec) {
          try {
            const result = await chrome.storage.local.get(["settings"]);
            const settings = result.settings || {};
            this.uiStyle = settings.uiStyle || "aesthetic";
          } catch (e) {
            console.warn("Failed to load UI style setting, using default:", e);
            this.uiStyle = "aesthetic";
          }
          document.body.classList.remove("ui-style-simple", "ui-style-aesthetic", "ui-style-aesthetic-old");
          document.body.classList.add(`ui-style-${this.uiStyle}`);
          const hostname = window.location.hostname;
          document.body.classList.remove("site-chatgpt", "site-gemini", "site-aistudio", "site-perplexity", "site-poe", "site-vertexaisearch");
          if (hostname.includes("chatgpt.com") || hostname.includes("chat.openai.com")) {
            document.body.classList.add("site-chatgpt");
          } else if (hostname.includes("aistudio.google.com")) {
            document.body.classList.add("site-aistudio");
          } else if (hostname.includes("gemini.google.com")) {
            document.body.classList.add("site-gemini");
          } else if (hostname.includes("perplexity.ai")) {
            document.body.classList.add("site-perplexity");
          } else if (hostname.includes("poe.com")) {
            document.body.classList.add("site-poe");
          } else if (hostname.includes("vertexaisearch.cloud.google.com")) {
            document.body.classList.add("site-vertexaisearch");
          }
          if (!this.button) this.createButton();
          if (!this.screenButton) this.createScreenRecordButton();
          if (!this.pauseButton) this.createPauseButton();
          if (!this.audioModule) this.createAudioModule();
          if (!this.screenModule) this.createScreenModule();
          if (document.getElementById("thoughtful-voice-btn")) return;
          let container = null;
          let insertBefore = null;
          if (targetSpec instanceof Element) {
            container = targetSpec;
          } else if (targetSpec && targetSpec.container) {
            container = targetSpec.container;
            insertBefore = targetSpec.insertBefore || null;
          }
          if (container) {
            const injectElements = (elements) => {
              elements.forEach((el) => {
                if (insertBefore) {
                  try {
                    container.insertBefore(el, insertBefore);
                  } catch (e) {
                    container.appendChild(el);
                  }
                } else {
                  container.appendChild(el);
                }
              });
            };
            injectElements([
              this.button,
              this.screenButton,
              this.pauseButton,
              this.audioModule,
              this.screenModule
            ]);
          } else {
            const fixedStyle = (el, right) => {
              el.style.position = "fixed";
              el.style.bottom = "100px";
              el.style.right = right;
              el.style.zIndex = "2147483600";
            };
            document.body.appendChild(this.button);
            fixedStyle(this.button, "20px");
            document.body.appendChild(this.screenButton);
            fixedStyle(this.screenButton, "80px");
            document.body.appendChild(this.pauseButton);
            fixedStyle(this.pauseButton, "140px");
            document.body.appendChild(this.audioModule);
            fixedStyle(this.audioModule, "200px");
            document.body.appendChild(this.screenModule);
            fixedStyle(this.screenModule, "300px");
          }
          console.log(`Buttons injected (UI Style: ${this.uiStyle})`);
        }
      };
    }
  });

  // src/content/storage.js
  var StorageHelper;
  var init_storage = __esm({
    "src/content/storage.js"() {
      StorageHelper = class {
        static blobToBase64(blob) {
          return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
        }
        static async saveRecording(metadata, blob) {
          try {
            let audioData = null;
            if (blob) {
              console.log(`Converting blob to Base64... size: ${(blob.size / 1024 / 1024).toFixed(2)} MB`);
              audioData = await this.blobToBase64(blob);
              console.log(`Base64 string length: ${(audioData.length / 1024 / 1024).toFixed(2)} MB`);
            }
            const settingsResult = await chrome.storage.local.get(["settings"]);
            const settings = settingsResult.settings || {};
            const maxRecordings = settings.maxRecordings || 10;
            const metadataToSave = { ...metadata };
            delete metadataToSave.audioData;
            const result = await chrome.storage.local.get(["recordings", "stats"]);
            const recordings = result.recordings || [];
            const stats = result.stats || { lifetimeAudioMs: 0, lifetimeVideoMs: 0, totalRecordings: 0 };
            if (metadata.type === "audio") {
              stats.lifetimeAudioMs = (stats.lifetimeAudioMs || 0) + (metadata.durationMs || 0);
            } else if (metadata.type === "video") {
              stats.lifetimeVideoMs = (stats.lifetimeVideoMs || 0) + (metadata.durationMs || 0);
            }
            stats.totalRecordings = (stats.totalRecordings || 0) + 1;
            while (recordings.length >= maxRecordings) {
              const oldest = recordings.pop();
              if (oldest && oldest.timestamp) {
                await chrome.storage.local.remove(`rec_data_${oldest.timestamp}`);
              }
            }
            recordings.unshift(metadataToSave);
            try {
              const storagePayload = {
                recordings,
                stats
              };
              if (audioData) {
                storagePayload[`rec_data_${metadata.timestamp}`] = audioData;
              }
              await chrome.storage.local.set(storagePayload);
              console.log(`Recording ${metadata.timestamp} saved with split data strategy.`);
              if (chrome.storage.local.getBytesInUse) {
                chrome.storage.local.getBytesInUse(null, (bytesInUse) => {
                  console.log(`Storage usage: ${(bytesInUse / 1024 / 1024).toFixed(2)} MB`);
                });
              }
            } catch (storageError) {
              console.error("Storage quota exceeded or save failed:", storageError);
              if (storageError.message && storageError.message.includes("QUOTA")) {
                console.warn("Attempting to save metadata only due to quota...");
                await chrome.storage.local.set({ recordings, stats });
              } else {
                throw storageError;
              }
            }
          } catch (e) {
            console.error("Failed to save recording:", e);
          }
        }
        static async getRecordings() {
          try {
            const result = await chrome.storage.local.get(["recordings"]);
            return result.recordings || [];
          } catch (e) {
            console.error("Failed to get recordings", e);
            return [];
          }
        }
        static async updateRecordingUrl(timestamp, newUrl) {
          try {
            const result = await chrome.storage.local.get(["recordings"]);
            const recordings = result.recordings || [];
            const recording = recordings.find((rec) => rec.timestamp === timestamp);
            if (recording) {
              recording.url = newUrl;
              await chrome.storage.local.set({ recordings });
              console.log(`Updated recording URL to: ${newUrl}`);
            }
          } catch (e) {
            console.error("Failed to update recording URL", e);
          }
        }
        static async isExtensionRecording(filename) {
          return filename.startsWith("Thoughtful-Voice_") || filename.startsWith("audio_") || filename.startsWith("video_recording_");
        }
      };
    }
  });

  // src/content/bubble.js
  var BubbleRenderer;
  var init_bubble = __esm({
    "src/content/bubble.js"() {
      init_storage();
      BubbleRenderer = class {
        constructor() {
          this.observer = null;
        }
        init() {
          this.observer = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
              if (mutation.addedNodes.length) {
                this.scanAndEnhance(mutation.target);
              }
            }
          });
          this.observer.observe(document.body, {
            childList: true,
            subtree: true
          });
          this.scanAndEnhance(document.body);
        }
        async scanAndEnhance(root) {
          const potentialAudioElements = root.querySelectorAll('audio, .audio-player, [data-file-type="audio"]');
        }
        // Note: Writing a robust "replacer" without seeing the DOM is dangerous.
        // I will implement a "Highlighter" that finds our specific filenames
        // and adds a class we can style.
        checkForOurFiles() {
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          let node;
          while (node = walker.nextNode()) {
            if (node.nodeValue.includes("audio_recording_") && node.nodeValue.includes(".wav")) {
              const container = node.parentElement;
              if (container.dataset.aiVoiceProcessed) return;
              container.dataset.aiVoiceProcessed = "true";
              container.classList.add("ai-voice-bubble-container");
              this.renderCustomBubble(container, node.nodeValue);
            }
          }
        }
        renderCustomBubble(container, filename) {
        }
      };
    }
  });

  // src/utils/config.js
  function generateFilename(type = "Audio", extension = "wav", platform = "") {
    const now = /* @__PURE__ */ new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    const seconds = String(now.getSeconds()).padStart(2, "0");
    const platformSuffix = platform ? `_${platform}` : "";
    const dateStr = `${year}${month}${day}_${hours}${minutes}${seconds}`;
    return `Thoughtful-Voice_${type}${platformSuffix}_${dateStr}.${extension}`;
  }
  function generateAudioFilename(platform = "", format = "wav") {
    return generateFilename("Audio", format, platform);
  }
  function generateVideoFilename(format = "mp4", platform = "") {
    return generateFilename("Video", format, platform);
  }
  var DEFAULT_PROMPT_TEXT;
  var init_config = __esm({
    "src/utils/config.js"() {
      DEFAULT_PROMPT_TEXT = "Please answer based on this audio";
    }
  });

  // src/content/strategies/base-strategy.js
  var BaseStrategy;
  var init_base_strategy = __esm({
    "src/content/strategies/base-strategy.js"() {
      init_config();
      BaseStrategy = class {
        constructor(name) {
          this.name = name;
        }
        // ========== Abstract Methods (MUST be implemented by subclasses) ==========
        /**
         * Wait for the DOM to be ready for button injection
         * @returns {Promise<void>}
         */
        async waitForDOM() {
          throw new Error(`${this.name}Strategy: waitForDOM() must be implemented`);
        }
        /**
         * Get the injection target for our buttons
         * @returns {{ container: HTMLElement, insertBefore: HTMLElement|null } | null}
         */
        getInjectionTarget() {
          throw new Error(`${this.name}Strategy: getInjectionTarget() must be implemented`);
        }
        /**
         * Get the main text input element for the platform
         * @returns {HTMLElement|null}
         */
        getInputElement() {
          throw new Error(`${this.name}Strategy: getInputElement() must be implemented`);
        }
        // ========== Optional Override Methods ==========
        /**
         * Get the priority order of upload strategies to try
         * Subclasses can override this to change the order or exclude certain methods
         * @returns {string[]} Array of strategy names: 'paste', 'fileInput', 'dragAndDrop'
         */
        getUploadStrategies() {
          return ["paste", "fileInput", "dragAndDrop"];
        }
        /**
         * Get file input element (some platforms may need custom selector)
         * @returns {HTMLElement|null}
         */
        getFileInputElement() {
          return document.querySelector('input[type="file"]');
        }
        /**
         * Get the drop zone for drag and drop uploads
         * Defaults to the input element, can be overridden
         * @returns {HTMLElement}
         */
        getDropZone() {
          return this.getInputElement() || document.body;
        }
        // ========== Common Upload Logic ==========
        /**
         * Handle audio file upload - tries multiple strategies in order
         * @param {Blob} blob - The audio blob to upload
         * @param {string} durationString - Duration string for logging
         */
        async handleUpload(blob, durationString, format = "wav", mimeType = null) {
          console.log(`${this.name}Strategy: Handling audio upload (${format.toUpperCase()})`);
          const resolvedMime = mimeType || blob.type || (format === "m4a" ? "audio/mp4" : format === "webm" ? "audio/webm" : "audio/wav");
          const filename = generateAudioFilename(this.name, format);
          const file = new File([blob], filename, { type: resolvedMime });
          const success = await this._executeUploadStrategies(file);
          if (success) {
            await this.insertText();
          } else {
            console.error(`${this.name}Strategy: All upload strategies failed`);
          }
        }
        /**
         * Handle video file upload - tries multiple strategies in order
         * @param {Object} result - Object containing blob, duration, and format
         */
        async handleVideoUpload(result) {
          console.log(`${this.name}Strategy: Handling video upload`);
          const blob = result.blob;
          const format = result.format || "mp4";
          const filename = this._generateVideoFilename(format);
          const mimeType = result.mimeType || (format === "mp4" ? "video/mp4" : "video/webm");
          const file = new File([blob], filename, { type: mimeType });
          const success = await this._executeUploadStrategies(file);
          if (success) {
            console.log(`${this.name}Strategy: Video upload successful (${format.toUpperCase()})`);
            await this.insertText();
          } else {
            console.error(`${this.name}Strategy: All video upload strategies failed`);
          }
        }
        /**
         * Insert prompt text into the input element
         * Only inserts if the text doesn't already exist in the input
         */
        async insertText() {
          const inputEl = this.getInputElement();
          if (!inputEl) {
            console.warn(`${this.name}Strategy: No input element found for text insertion`);
            return;
          }
          const result = await chrome.storage.local.get(["settings"]);
          const textToInsert = result.settings?.promptText || DEFAULT_PROMPT_TEXT;
          const currentContent = this._getInputContent(inputEl);
          if (currentContent.includes(textToInsert)) {
            console.log(`${this.name}Strategy: Prompt text already exists, skipping insertion`);
            return;
          }
          inputEl.focus();
          const success = document.execCommand("insertText", false, textToInsert);
          if (!success) {
            if (inputEl.tagName === "TEXTAREA" || inputEl.tagName === "INPUT") {
              const currentValue = inputEl.value || "";
              inputEl.value = currentValue + (currentValue ? "\n" : "") + textToInsert;
              inputEl.dispatchEvent(new Event("input", { bubbles: true }));
            } else if (inputEl.getAttribute("contenteditable") || inputEl.getAttribute("role") === "textbox") {
              inputEl.innerText += textToInsert;
              inputEl.dispatchEvent(new Event("input", { bubbles: true }));
            }
          }
        }
        /**
         * Get the current text content of an input element
         * Works with textarea, input, and contenteditable elements
         * @param {HTMLElement} inputEl - The input element
         * @returns {string} - The current text content
         */
        _getInputContent(inputEl) {
          if (inputEl.tagName === "TEXTAREA" || inputEl.tagName === "INPUT") {
            return inputEl.value || "";
          } else {
            return inputEl.innerText || inputEl.textContent || "";
          }
        }
        // ========== Private Helper Methods ==========
        /**
         * Public wrapper for uploading files from external callers (e.g., popup insertion)
         * @param {File} file - The file to upload
         * @returns {Promise<boolean>} - Whether upload succeeded
         */
        async uploadFile(file) {
          return await this._executeUploadStrategies(file);
        }
        /**
         * Execute upload strategies in order until one succeeds
         * @param {File} file - The file to upload
         * @returns {Promise<boolean>} - Whether any strategy succeeded
         */
        _hasOverlayHost() {
          return Boolean(document.querySelector('[data-ai-overlay="true"]'));
        }
        async _overlayBridgeUpload(file) {
          if (!this._hasOverlayHost()) return false;
          return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
              const requestId = `ext_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
              let settled = false;
              const timer = setTimeout(() => {
                if (settled) return;
                settled = true;
                window.removeEventListener("message", onAck);
                resolve(false);
              }, 8e3);
              const onAck = (ev) => {
                if (ev.source !== window || ev.data?.type !== "EXT_MEDIA_ATTACH_ACK" || ev.data.requestId !== requestId) return;
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                window.removeEventListener("message", onAck);
                resolve(Boolean(ev.data.ok));
              };
              window.addEventListener("message", onAck);
              window.postMessage({
                type: "EXT_MEDIA_ATTACH",
                requestId,
                fileName: file.name,
                fileType: file.type,
                lastModified: file.lastModified,
                fileData: reader.result
              }, "*");
            };
            reader.onerror = () => resolve(false);
            reader.readAsDataURL(file);
          });
        }
        async _executeUploadStrategies(file) {
          if (this._hasOverlayHost()) {
            try {
              const bridged = await this._overlayBridgeUpload(file);
              if (bridged) {
                console.log(`${this.name}Strategy: Overlay bridge upload succeeded`);
                return true;
              }
            } catch (e) {
              console.warn(`${this.name}Strategy: Overlay bridge failed, falling back...`, e);
            }
          }
          const strategies = this.getUploadStrategies();
          for (const strategyName of strategies) {
            try {
              console.log(`${this.name}Strategy: Trying ${strategyName} upload...`);
              const success = await this._tryUploadStrategy(strategyName, file);
              if (success) {
                console.log(`${this.name}Strategy: ${strategyName} upload succeeded`);
                return true;
              }
            } catch (e) {
              console.warn(`${this.name}Strategy: ${strategyName} failed, trying next...`, e);
            }
          }
          return false;
        }
        /**
         * Try a specific upload strategy
         * @param {string} strategyName - Name of the strategy to try
         * @param {File} file - The file to upload
         * @returns {Promise<boolean>} - Whether the strategy succeeded
         */
        async _tryUploadStrategy(strategyName, file) {
          switch (strategyName) {
            case "paste":
              return await this._pasteUpload(file);
            case "fileInput":
              return await this._fileInputUpload(file);
            case "dragAndDrop":
              return await this._dragAndDropUpload(file);
            default:
              console.warn(`${this.name}Strategy: Unknown upload strategy: ${strategyName}`);
              return false;
          }
        }
        /**
         * Upload file via clipboard paste event
         * @param {File} file - The file to upload
         * @returns {Promise<boolean>} - Whether the upload succeeded
         */
        async _pasteUpload(file) {
          const targetEl = this.getInputElement();
          if (!targetEl) {
            console.warn(`${this.name}Strategy: No input element for paste upload`);
            return false;
          }
          const dataTransfer = new DataTransfer();
          dataTransfer.items.add(file);
          const pasteEvent = new ClipboardEvent("paste", {
            bubbles: true,
            cancelable: true,
            clipboardData: dataTransfer
          });
          targetEl.focus();
          targetEl.dispatchEvent(pasteEvent);
          console.log(`${this.name}Strategy: Paste event dispatched`);
          return true;
        }
        /**
         * Upload file via hidden file input
         * @param {File} file - The file to upload
         * @returns {Promise<boolean>} - Whether the upload succeeded
         */
        async _fileInputUpload(file) {
          const fileInput = this.getFileInputElement();
          if (!fileInput) {
            console.warn(`${this.name}Strategy: No file input found`);
            return false;
          }
          const dataTransfer = new DataTransfer();
          dataTransfer.items.add(file);
          fileInput.files = dataTransfer.files;
          const changeEvent = new Event("change", { bubbles: true });
          fileInput.dispatchEvent(changeEvent);
          console.log(`${this.name}Strategy: File input upload completed`);
          return true;
        }
        /**
         * Upload file via drag and drop
         * @param {File} file - The file to upload
         * @returns {Promise<boolean>} - Whether the upload succeeded
         */
        async _dragAndDropUpload(file) {
          const dropZone = this.getDropZone();
          if (!dropZone) {
            console.warn(`${this.name}Strategy: No drop zone found`);
            return false;
          }
          const dataTransfer = new DataTransfer();
          dataTransfer.items.add(file);
          const createEvent = (type) => new DragEvent(type, {
            bubbles: true,
            cancelable: true,
            composed: true,
            view: window,
            dataTransfer
          });
          dropZone.dispatchEvent(createEvent("dragenter"));
          await this._delay(50);
          dropZone.dispatchEvent(createEvent("dragover"));
          await this._delay(50);
          dropZone.dispatchEvent(createEvent("drop"));
          console.log(`${this.name}Strategy: Drag and drop completed`);
          return true;
        }
        /**
         * Generate a video filename with timestamp
         * @param {string} format - Video format (webm or mp4)
         * @returns {string} - Generated filename
         */
        _generateVideoFilename(format) {
          const now = /* @__PURE__ */ new Date();
          const dateStr = now.toLocaleDateString("zh-CN", {
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
          }).replace(/\//g, "-");
          const timeStr = now.toLocaleTimeString("zh-CN", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: false
          }).replace(/:/g, "-");
          return `Screen-${dateStr}_${timeStr}.${format}`;
        }
        /**
         * Utility delay function
         * @param {number} ms - Milliseconds to delay
         * @returns {Promise<void>}
         */
        _delay(ms) {
          return new Promise((resolve) => setTimeout(resolve, ms));
        }
        // ========== DOM Utility Methods ==========
        /**
         * Wait for an element to appear in the DOM
         * @param {string} selector - CSS selector
         * @param {number} timeout - Maximum wait time in ms (default: 10000)
         * @returns {Promise<HTMLElement|null>}
         */
        async _waitForElement(selector, timeout = 1e4) {
          const startTime = Date.now();
          return new Promise((resolve) => {
            const check = () => {
              const element = document.querySelector(selector);
              if (element) {
                resolve(element);
                return;
              }
              if (Date.now() - startTime > timeout) {
                resolve(null);
                return;
              }
              setTimeout(check, 100);
            };
            check();
          });
        }
        /**
         * Check if an element is inside a temporary popup, menu, modal, or overlay layer
         * @param {HTMLElement} element - The element to check
         * @returns {boolean} - True if the element is inside a popup/menu/dialog
         */
        _isTemporaryPopup(element) {
          if (!element || !(element instanceof Element)) return false;
          const popupSelector = [
            '[role="menu"]',
            '[role="menuitem"]',
            '[role="listbox"]',
            '[role="dialog"]',
            '[role="tooltip"]',
            "mat-menu-panel",
            ".mat-mdc-menu-panel",
            ".mat-menu-content",
            ".mat-bottom-sheet-container",
            ".cdk-overlay-pane",
            ".cdk-overlay-container",
            "[popover]",
            ".popover",
            "dialog",
            "[data-radix-popper-content-wrapper]",
            "[data-floating-ui-portal]"
          ].join(", ");
          return Boolean(element.closest(popupSelector));
        }
        /**
         * Find parent element matching a condition
         * @param {HTMLElement} element - Starting element
         * @param {Function} condition - Function that returns true when parent is found
         * @param {number} maxDepth - Maximum depth to search (default: 10)
         * @returns {HTMLElement|null}
         */
        _findParent(element, condition, maxDepth = 10) {
          let current = element;
          let depth = 0;
          while (current && depth < maxDepth) {
            if (condition(current)) {
              return current;
            }
            current = current.parentElement;
            depth++;
          }
          return null;
        }
      };
    }
  });

  // src/content/strategies/gemini-model-manager.js
  var GeminiModelManager;
  var init_gemini_model_manager = __esm({
    "src/content/strategies/gemini-model-manager.js"() {
      GeminiModelManager = class {
        constructor() {
          this.storageKey = "geminiModelLock";
          this.isBypassSend = false;
          this.isSwitching = false;
          this.isHandlingSend = false;
          this.activeSwitchPromise = null;
          this.pillEl = null;
          this.observerTimer = null;
          this.isUserComposing = false;
          this.lastTypingAt = 0;
          this.isWaitingPillVisible = false;
          this.hasDeferredAlignment = false;
          this.lastPillSignature = "";
          this.waitingStatusTimer = null;
          this.config = {
            lockedModel: null,
            // Stable data-mode-id (e.g. 'e6fa609c3fa255c0') or normalized slug
            lockedModelName: null,
            // Clean display name (e.g. '4 Neon', 'Auto', '4 Hydrogen')
            lockedModelTokens: [],
            // Lowercase match tokens (e.g. ['deeper analysis', '4 neon', 'neon'])
            lockedThinking: null,
            // 'low' | 'medium' | 'high' | true (legacy toggle) | null
            lockedThinkingName: null
            // 'Low' | 'Medium' | 'High' | 'Extended thinking' | null
          };
          this.runtimeState = {
            mainModelId: null,
            mainModelText: null,
            thinkingLevel: null,
            thinkingActive: false,
            thinkingUnsupportedFor: null,
            isSynced: false
          };
        }
        /**
         * Initialize Gemini Model Manager
         */
        async init() {
          await this.loadConfig();
          this.listenToStorageChanges();
          this.createPill();
          this.initTypingTracker();
          this.initMenuObserver();
          this.initSendInterceptor();
          this.initRouteWatcher();
          this.initProactiveCheck();
          this.initWaitingStatusWatcher();
          this.initCapsuleResponsiveness();
          this.log("Initialized successfully with config:", this.config);
        }
        log(...args) {
          console.log("%c[TV-GeminiModel]%c", "background:#ffb800;color:#000;font-weight:bold;border-radius:3px;padding:1px 4px;", "color:inherit;", ...args);
        }
        warn(...args) {
          console.warn("%c[TV-GeminiModel]%c", "background:#ff9800;color:#000;font-weight:bold;border-radius:3px;padding:1px 4px;", "color:inherit;", ...args);
        }
        error(...args) {
          console.error("%c[TV-GeminiModel]%c", "background:#f44336;color:#fff;font-weight:bold;border-radius:3px;padding:1px 4px;", "color:inherit;", ...args);
        }
        // ==========================================
        // 1. Storage & State Synchronization
        // ==========================================
        async loadConfig() {
          try {
            const result = await chrome.storage.local.get([this.storageKey]);
            if (result && result[this.storageKey]) {
              const stored = result[this.storageKey];
              const lockedModel = stored.lockedModel ?? (stored.locked ? stored.targetModel : null);
              const lockedModelName = stored.lockedModelName ?? (stored.locked ? stored.targetModelName : null);
              const lockedModelTokens = Array.isArray(stored.lockedModelTokens) ? stored.lockedModelTokens : this.buildMatchTokens(lockedModelName || "", lockedModel || "");
              this.config = {
                lockedModel,
                lockedModelName,
                lockedModelTokens,
                lockedThinking: stored.lockedThinking ?? (stored.thinking === true ? "high" : stored.lockedEffort ?? null),
                lockedThinkingName: stored.lockedThinkingName ?? null
              };
              this.updateAllOpenStars();
            }
          } catch (e) {
            this.warn("Failed to load configuration from storage:", e);
          }
        }
        async saveConfig(newConfig) {
          this.config = { ...this.config, ...newConfig };
          this.runtimeState.isSynced = false;
          this.runtimeState.thinkingUnsupportedFor = null;
          try {
            await chrome.storage.local.set({ [this.storageKey]: this.config });
            this.log("Saved model lock configuration:", this.config);
          } catch (e) {
            this.error("Failed to save configuration:", e);
          }
        }
        listenToStorageChanges() {
          try {
            chrome.storage.onChanged.addListener((changes, areaName) => {
              if (areaName === "local" && changes[this.storageKey]) {
                const newVal = changes[this.storageKey].newValue || {};
                this.config = {
                  lockedModel: newVal.lockedModel ?? null,
                  lockedModelName: newVal.lockedModelName ?? null,
                  lockedModelTokens: Array.isArray(newVal.lockedModelTokens) ? newVal.lockedModelTokens : [],
                  lockedThinking: newVal.lockedThinking ?? null,
                  lockedThinkingName: newVal.lockedThinkingName ?? null
                };
                this.runtimeState.isSynced = false;
                this.runtimeState.thinkingUnsupportedFor = null;
                this.updateAllOpenStars();
              }
            });
          } catch (e) {
            this.warn("Could not register storage change listener:", e);
          }
        }
        // ==========================================
        // 2. Dropdown Star Buttons (Structure-Driven)
        // ==========================================
        /**
         * Observe DOM for Gemini model dropdown overlay with throttling
         */
        initMenuObserver() {
          const scheduleCheck = () => {
            if (this.observerTimer) return;
            this.observerTimer = setTimeout(() => {
              this.observerTimer = null;
              this.checkAndInjectStars();
            }, 60);
          };
          const observer = new MutationObserver((mutations) => {
            if (!document.querySelector('[data-test-id="gem-mode-menu"], .cdk-overlay-pane')) {
              return;
            }
            for (const m of mutations) {
              if (m.type === "childList" || m.attributeName === "data-visible" || m.attributeName === "aria-checked" || m.attributeName === "style") {
                scheduleCheck();
                return;
              }
            }
          });
          observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ["data-visible", "aria-checked"]
          });
        }
        /**
         * Query active Gemini model menus (including nested thinking submenu) and inject stars
         */
        checkAndInjectStars() {
          if (this.isSwitching) return;
          const menuPanels = document.querySelectorAll(
            '[data-test-id="bard-mode-desktop-gem-menu"], gem-menu[data-test-id="gem-mode-menu"], .cdk-overlay-pane, [role="menu"], .mat-mdc-menu-panel'
          );
          if (!menuPanels || menuPanels.length === 0) return;
          const processedItems = /* @__PURE__ */ new Set();
          menuPanels.forEach((panel) => {
            if (!this.isRealModelMenuPanel(panel)) return;
            const allItems = panel.querySelectorAll(
              'gem-menu-item, [data-mode-id], [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], button.mat-mdc-menu-item, button.bard-mode-list-button, .mode-item'
            );
            if (allItems.length === 0) return;
            const itemsArray = Array.from(allItems);
            const leafWrappers = itemsArray.filter((item) => {
              return !itemsArray.some((other) => other !== item && other.contains(item));
            });
            leafWrappers.forEach((item) => {
              if (processedItems.has(item)) return;
              processedItems.add(item);
              this.syncStarOnMenuItem(item);
            });
          });
        }
        /**
         * Remove any star button & host styling from non-selectable items (e.g. submenu triggers, upsells)
         */
        cleanupStarFromMenuItem(item) {
          if (!item) return;
          const staleBtn = item.querySelector(":scope > .tv-model-star-btn");
          if (staleBtn) {
            staleBtn.remove();
          }
          item.classList.remove("tv-star-host");
          if (item.style.paddingRight === "60px") {
            item.style.paddingRight = "";
          }
        }
        /**
         * Inject or update star button on a single selectable leaf menu item
         */
        syncStarOnMenuItem(item) {
          const typeInfo = this.identifyMenuItem(item);
          if (!typeInfo) {
            this.cleanupStarFromMenuItem(item);
            return;
          }
          item.classList.add("tv-star-host");
          let starBtn = item.querySelector(":scope > .tv-model-star-btn");
          if (starBtn) {
            starBtn.dataset.itemType = typeInfo.type;
            starBtn.dataset.itemId = typeInfo.id;
            starBtn.dataset.itemName = typeInfo.name;
            starBtn.dataset.tooltipName = typeInfo.tooltipName || typeInfo.name;
            starBtn.dataset.matchTokens = JSON.stringify(typeInfo.tokens || []);
            this.updateStarState(item, typeInfo);
            return;
          }
          starBtn = document.createElement("button");
          starBtn.type = "button";
          starBtn.className = "tv-model-star-btn";
          starBtn.dataset.itemType = typeInfo.type;
          starBtn.dataset.itemId = typeInfo.id;
          starBtn.dataset.itemName = typeInfo.name;
          starBtn.dataset.tooltipName = typeInfo.tooltipName || typeInfo.name;
          starBtn.dataset.matchTokens = JSON.stringify(typeInfo.tokens || []);
          starBtn.innerHTML = `
            <svg viewBox="0 0 24 24">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" stroke-linejoin="round" stroke-linecap="round"/>
            </svg>
        `;
          const stopAndHandle = async (e) => {
            e.stopPropagation();
            e.stopImmediatePropagation();
            e.preventDefault();
            if (e.type === "click") {
              const liveInfo = {
                type: starBtn.dataset.itemType,
                id: starBtn.dataset.itemId,
                name: starBtn.dataset.itemName,
                tooltipName: starBtn.dataset.tooltipName,
                tokens: this.safeParseJson(starBtn.dataset.matchTokens, [])
              };
              await this.handleStarClick(liveInfo);
            }
          };
          ["pointerdown", "mousedown", "pointerup", "mouseup", "click"].forEach((evt) => {
            starBtn.addEventListener(evt, stopAndHandle, true);
          });
          item.appendChild(starBtn);
          this.updateStarState(item, typeInfo);
        }
        safeParseJson(raw, fallback) {
          try {
            return raw ? JSON.parse(raw) : fallback;
          } catch {
            return fallback;
          }
        }
        /**
         * Check whether an element is rendered, visible, and ready to receive pointer events
         */
        isElementInteractable(el) {
          if (!el || !el.isConnected) return false;
          const rect = el.getBoundingClientRect();
          if (rect.width <= 4 || rect.height <= 4) return false;
          const style = window.getComputedStyle(el);
          if (style.display === "none" || style.visibility === "hidden" || style.pointerEvents === "none") {
            return false;
          }
          const opacity = parseFloat(style.opacity || "1");
          return Number.isNaN(opacity) ? true : opacity > 0.5;
        }
        async waitForElementInteractable(elOrGetter, timeoutMs = 600) {
          const start = Date.now();
          while (Date.now() - start < timeoutMs) {
            const el = typeof elOrGetter === "function" ? elOrGetter() : elOrGetter;
            if (this.isElementInteractable(el)) {
              return el;
            }
            await this.delay(40);
          }
          return typeof elOrGetter === "function" ? elOrGetter() : elOrGetter;
        }
        /**
         * Wait until an element is visible AND its bounding box stops moving/resizing
         * (prevents clicking off-target while Angular CDK/Gemini menu animations or flip-positioning are in progress)
         */
        async waitForRectStable(elOrGetter, { timeoutMs = 800, settleMs = 65, maxDelta = 1.5 } = {}) {
          const start = Date.now();
          let lastRect = null;
          let stableCount = 0;
          while (Date.now() - start < timeoutMs) {
            const el = typeof elOrGetter === "function" ? elOrGetter() : elOrGetter;
            if (this.isElementInteractable(el)) {
              const rect = el.getBoundingClientRect();
              if (lastRect && Math.abs(rect.left - lastRect.left) <= maxDelta && Math.abs(rect.top - lastRect.top) <= maxDelta && Math.abs(rect.width - lastRect.width) <= maxDelta && Math.abs(rect.height - lastRect.height) <= maxDelta) {
                stableCount++;
                if (stableCount >= 1) {
                  return el;
                }
              } else {
                stableCount = 0;
              }
              lastRect = rect;
            } else {
              lastRect = null;
              stableCount = 0;
            }
            await this.delay(settleMs);
          }
          return typeof elOrGetter === "function" ? elOrGetter() : elOrGetter;
        }
        describeElement(el) {
          if (!el || !(el instanceof Element)) return "null";
          const tag = el.tagName.toLowerCase();
          const id = el.id ? `#${el.id}` : "";
          const cls = typeof el.className === "string" && el.className.trim() ? `.${el.className.trim().split(/\s+/).slice(0, 3).join(".")}` : "";
          return `${tag}${id}${cls}`;
        }
        /**
         * Find a verified hit point inside `item` (away from the right-side star button)
         * using `document.elementFromPoint` so we never click through onto a backdrop or neighbor.
         */
        resolveHitTarget(item) {
          const textTarget = item.querySelector(
            ".label-container, .label, .mode-title, .title, .title-and-description, .mat-mdc-menu-item-text, .gds-mode-title, gem-menu-item-content"
          ) || item.firstElementChild || item;
          const itemRect = item.getBoundingClientRect();
          const textRect = textTarget.getBoundingClientRect();
          const useRect = textRect.width > 8 && textRect.height > 8 ? textRect : itemRect;
          const starBtn = item.querySelector(":scope > .tv-model-star-btn");
          const starLeft = starBtn ? starBtn.getBoundingClientRect().left : Infinity;
          const safeRight = Math.min(useRect.right - 8, itemRect.right - 12, starLeft - 6);
          const safeLeft = Math.max(useRect.left + 8, itemRect.left + 8);
          const safeWidth = Math.max(4, safeRight - safeLeft);
          const clampX = (x) => Math.max(1, Math.min(window.innerWidth - 2, x));
          const clampY = (y) => Math.max(1, Math.min(window.innerHeight - 2, y));
          const midY = clampY(useRect.top + useRect.height / 2);
          const upperY = clampY(useRect.top + useRect.height * 0.35);
          const lowerY = clampY(useRect.top + useRect.height * 0.65);
          const candidates = [
            { x: clampX(safeLeft + safeWidth * 0.42), y: midY },
            { x: clampX(safeLeft + safeWidth * 0.25), y: midY },
            { x: clampX(safeLeft + safeWidth * 0.58), y: midY },
            { x: clampX(safeLeft + safeWidth * 0.42), y: upperY },
            { x: clampX(safeLeft + safeWidth * 0.42), y: lowerY }
          ];
          let firstActualTop = null;
          for (const pt of candidates) {
            const topEl = document.elementFromPoint(pt.x, pt.y);
            if (!firstActualTop) firstActualTop = topEl;
            if (topEl && (topEl === item || item.contains(topEl)) && !topEl.closest(".tv-model-star-btn")) {
              return {
                hitEl: topEl,
                textTarget,
                clientX: pt.x,
                clientY: pt.y,
                hitVerified: true,
                actualTopEl: topEl
              };
            }
          }
          const fallbackPt = candidates[0];
          return {
            hitEl: textTarget,
            textTarget,
            clientX: fallbackPt.x,
            clientY: fallbackPt.y,
            hitVerified: false,
            actualTopEl: firstActualTop
          };
        }
        /**
         * Move pointer onto a menu item (and its submenu container) and dwell briefly
         * so hover-intent & Angular/Wiz handlers settle without prematurely closing the submenu.
         */
        async hoverAndDwell(item, dwellMs = 240) {
          if (!item || !item.isConnected) return null;
          const targetInfo = this.resolveHitTarget(item);
          const { hitEl, textTarget, clientX, clientY } = targetInfo;
          const dispatchTarget = hitEl || textTarget || item;
          const submenuContainer = item.closest('.submenu-container, gem-menu, [role="menu"]');
          const fireMove = (dx = 0, dy = 0, includeEnter = false) => {
            const init = {
              bubbles: true,
              cancelable: true,
              composed: true,
              view: window,
              clientX: clientX + dx,
              clientY: clientY + dy,
              pointerType: "mouse",
              isPrimary: true
            };
            try {
              if (includeEnter) {
                if (submenuContainer && submenuContainer !== item) {
                  submenuContainer.dispatchEvent(new PointerEvent("pointerenter", { ...init, bubbles: false }));
                  submenuContainer.dispatchEvent(new MouseEvent("mouseenter", { ...init, bubbles: false }));
                }
                item.dispatchEvent(new PointerEvent("pointerenter", { ...init, bubbles: false }));
                item.dispatchEvent(new MouseEvent("mouseenter", { ...init, bubbles: false }));
                if (dispatchTarget !== item) {
                  dispatchTarget.dispatchEvent(new PointerEvent("pointerenter", { ...init, bubbles: false }));
                  dispatchTarget.dispatchEvent(new MouseEvent("mouseenter", { ...init, bubbles: false }));
                }
              }
              dispatchTarget.dispatchEvent(new PointerEvent("pointerover", init));
              dispatchTarget.dispatchEvent(new MouseEvent("mouseover", init));
              dispatchTarget.dispatchEvent(new PointerEvent("pointermove", init));
              dispatchTarget.dispatchEvent(new MouseEvent("mousemove", init));
            } catch (e) {
            }
          };
          fireMove(0, 0, true);
          const firstHalf = Math.max(60, Math.round(dwellMs * 0.55));
          const secondHalf = Math.max(60, dwellMs - firstHalf);
          await this.delay(firstHalf);
          if (item.isConnected) {
            fireMove(2, 0, false);
          }
          await this.delay(secondHalf);
          return targetInfo;
        }
        /**
         * Target and click a menu item with a single unified, coordinate-verified event stream
         * (no mismatched (0,0) .click() follow-up that can register as an outside click)
         */
        clickElementLeftBiased(item, { preferHost = false } = {}) {
          if (!item || !item.isConnected) return { hitVerified: false };
          const targetInfo = this.resolveHitTarget(item);
          const { hitEl, textTarget, clientX, clientY, hitVerified, actualTopEl } = targetInfo;
          if (!hitVerified) {
            this.warn(
              `[ClickCalib] Point (${Math.round(clientX)}, ${Math.round(clientY)}) hit ${this.describeElement(actualTopEl)} instead of ${this.describeElement(item)}`
            );
          }
          const clickTarget = preferHost ? item : hitEl || textTarget || item;
          try {
            const baseInit = {
              bubbles: true,
              cancelable: true,
              composed: true,
              view: window,
              clientX,
              clientY,
              button: 0,
              buttons: 1
            };
            clickTarget.dispatchEvent(new PointerEvent("pointerdown", { ...baseInit, pointerType: "mouse", isPrimary: true }));
            clickTarget.dispatchEvent(new MouseEvent("mousedown", baseInit));
            clickTarget.dispatchEvent(new PointerEvent("pointerup", { ...baseInit, buttons: 0, pointerType: "mouse", isPrimary: true }));
            clickTarget.dispatchEvent(new MouseEvent("mouseup", { ...baseInit, buttons: 0 }));
            clickTarget.dispatchEvent(new MouseEvent("click", { ...baseInit, buttons: 0, detail: 1 }));
          } catch (e) {
            if (typeof clickTarget.click === "function") {
              clickTarget.click();
            }
          }
          return targetInfo;
        }
        /**
         * Structural guard: detect submenu trigger items (e.g. "Thinking level ▶")
         */
        isSubmenuTrigger(item) {
          if (!item) return false;
          const hasPopup = item.getAttribute("aria-haspopup");
          if (hasPopup === "true" || hasPopup === "menu") return true;
          if (item.hasAttribute("aria-controls")) return true;
          if (item.getAttribute("value") === "thinking_level") return true;
          if (item.classList.contains("mat-mdc-menu-item-submenu-trigger")) return true;
          if (item.querySelector(
            'mat-icon[fonticon="arrow_right"], mat-icon[data-mat-icon-name="arrow_right"], mat-icon[fonticon="chevron_right"], mat-icon[data-mat-icon-name="chevron_right"]'
          )) {
            return true;
          }
          return false;
        }
        /**
         * Structural guard: detect locked/upsell/disabled items (e.g. "4 Carbon" with lock icon)
         */
        isLockedOrDisabledItem(item) {
          if (!item) return true;
          if (item.disabled || item.getAttribute("aria-disabled") === "true") return true;
          const modeId = (item.getAttribute("data-mode-id") || "").toLowerCase();
          if (modeId.startsWith("upsell_")) return true;
          if (item.querySelector(
            'mat-icon[fonticon="lock"], mat-icon[data-mat-icon-name="lock"], mat-icon[fonticon="lock_outline"], mat-icon[data-mat-icon-name="lock_outline"]'
          )) {
            return true;
          }
          return false;
        }
        /**
         * Check whether an item lives inside a nested thinking submenu
         */
        isInsideThinkingSubmenu(item) {
          if (!item) return false;
          if (item.closest(".submenu-container")) return true;
          const parentMenu = item.closest('gem-menu[id], [role="menu"][id]');
          if (parentMenu && parentMenu.id) {
            const controller = document.querySelector(`[aria-controls="${CSS.escape(parentMenu.id)}"]`);
            if (controller && (controller.getAttribute("value") === "thinking_level" || controller.closest('[data-test-id="gem-mode-menu"]'))) {
              return true;
            }
          }
          return false;
        }
        /**
         * Extract clean label & sublabel from a Gemini menu item
         */
        extractItemLabels(item) {
          const labelEl = item.querySelector(".label, .mode-title, .title, .gds-mode-title");
          const sublabelEl = item.querySelector(".sublabel, .mode-description, .description");
          const label = labelEl ? this.cleanText(labelEl) : "";
          const sublabel = sublabelEl ? this.cleanText(sublabelEl) : "";
          if (label) {
            return { label, sublabel };
          }
          const clone = item.cloneNode(true);
          clone.querySelectorAll(".tv-model-star-btn, mat-icon, gem-icon").forEach((el) => el.remove());
          const lines = (clone.textContent || "").split("\n").map((s) => s.trim()).filter(Boolean);
          return {
            label: lines[0] || "",
            sublabel: lines[1] || ""
          };
        }
        /**
         * Build lowercase matching tokens so trigger pill ("Neon", "Hydrogen", "Auto") matches saved locks
         */
        buildMatchTokens(label, sublabel) {
          const tokens = /* @__PURE__ */ new Set();
          const add = (str) => {
            const clean = (str || "").toLowerCase().trim();
            if (!clean || clean.length < 2) return;
            tokens.add(clean);
            const noVersion = clean.replace(/^(?:gemini\s+)?\d+(?:\.\d+)?\s+/i, "").trim();
            if (noVersion && noVersion.length >= 2) {
              tokens.add(noVersion);
            }
            const noGemini = clean.replace(/^gemini\s+/i, "").trim();
            if (noGemini && noGemini.length >= 2) {
              tokens.add(noGemini);
            }
          };
          add(label);
          if (sublabel && sublabel.split(/\s+/).length <= 3 && sublabel.length <= 28) {
            add(sublabel);
          }
          return Array.from(tokens);
        }
        slugify(text) {
          return (text || "").toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, "-").replace(/^-+|-+$/g, "");
        }
        /**
         * Legacy keyword normalizer (used only as compatibility fallback)
         */
        normalizeLegacyModelId(text) {
          const lower = (text || "").toLowerCase();
          if (lower.includes("lite")) return "lite";
          if (lower.includes("pro") && !lower.includes("flash")) return "pro";
          if (lower.includes("flash")) return "flash";
          return null;
        }
        /**
         * Normalize thinking level string ('low', 'medium', 'high')
         */
        normalizeThinkingLevel(text) {
          const lower = (text || "").toLowerCase().trim();
          if (!lower) return null;
          if (/^low\b/i.test(lower) || lower === "low" || lower === "\u4F4E" || lower.includes("fast and efficient") || lower.includes("quick and efficient") || lower.includes("\u5FEB\u901F\u9AD8\u6548")) {
            return "low";
          }
          if (/^medium\b/i.test(lower) || lower === "medium" || lower === "\u4E2D" || lower.includes("balanced depth") || lower.includes("\u5747\u8861\u6DF1\u5EA6")) {
            return "medium";
          }
          if (/^high\b/i.test(lower) || lower === "high" || lower === "\u9AD8" || lower.includes("extra thorough") || lower.includes("\u6DF1\u5EA6\u601D\u8003")) {
            return "high";
          }
          return null;
        }
        /**
         * Identify whether a selectable leaf menu item is a main model or thinking option.
         * Submenu triggers ("Thinking level ▶") and locked upsell items return null.
         */
        identifyMenuItem(item) {
          if (!item) return null;
          if (this.isSubmenuTrigger(item) || this.isLockedOrDisabledItem(item)) {
            return null;
          }
          const { label, sublabel } = this.extractItemLabels(item);
          if (this.isInsideThinkingSubmenu(item)) {
            const levelId = this.normalizeThinkingLevel(label) || this.normalizeThinkingLevel(sublabel);
            if (!levelId) return null;
            const displayName = label || levelId.charAt(0).toUpperCase() + levelId.slice(1);
            return {
              type: "thinking",
              id: levelId,
              name: displayName,
              tooltipName: displayName,
              tokens: [levelId, displayName.toLowerCase()]
            };
          }
          const hasSwitch = !!item.querySelector('mat-slide-toggle, [role="switch"], input[type="checkbox"], .mdc-switch');
          if (hasSwitch) {
            return {
              type: "thinking",
              id: "thinking",
              name: label || "Extended thinking",
              tooltipName: label || "Extended thinking",
              tokens: ["thinking"]
            };
          }
          const modeIdAttr = item.getAttribute("data-mode-id");
          const inMainModeMenu = !!item.closest('gem-menu[data-test-id="gem-mode-menu"], [data-test-id="bard-mode-desktop-gem-menu"]');
          if (modeIdAttr || inMainModeMenu) {
            if (!label && !sublabel) return null;
            const conciseSublabel = sublabel && sublabel.split(/\s+/).length <= 3 && sublabel.length <= 24 ? sublabel : "";
            const displayName = conciseSublabel || label;
            const tooltipName = conciseSublabel && label && conciseSublabel.toLowerCase() !== label.toLowerCase() ? `${label} \xB7 ${conciseSublabel}` : displayName;
            const id = modeIdAttr || this.slugify(displayName);
            const tokens = this.buildMatchTokens(label, sublabel);
            return {
              type: "model",
              id,
              name: displayName,
              tooltipName,
              tokens
            };
          }
          const standaloneLevel = this.normalizeThinkingLevel(label);
          if (standaloneLevel) {
            const displayName = label || standaloneLevel.charAt(0).toUpperCase() + standaloneLevel.slice(1);
            return {
              type: "thinking",
              id: standaloneLevel,
              name: displayName,
              tooltipName: displayName,
              tokens: [standaloneLevel, displayName.toLowerCase()]
            };
          }
          const legacyId = this.normalizeLegacyModelId(`${label} ${sublabel}`);
          if (legacyId) {
            const displayName = label || legacyId.toUpperCase();
            return {
              type: "model",
              id: legacyId,
              name: displayName,
              tooltipName: displayName,
              tokens: this.buildMatchTokens(label, sublabel)
            };
          }
          return null;
        }
        /**
         * Check whether a parsed menu item matches the currently locked model config
         */
        doesItemMatchLockedModel(typeInfo) {
          if (!typeInfo || typeInfo.type !== "model" || !this.config.lockedModel) {
            return false;
          }
          if (typeInfo.id === this.config.lockedModel) {
            return true;
          }
          const lockedLower = String(this.config.lockedModel).toLowerCase();
          if (lockedLower === "flash" || lockedLower === "pro" || lockedLower === "lite") {
            const combined = `${typeInfo.name} ${(typeInfo.tokens || []).join(" ")}`.toLowerCase();
            return this.normalizeLegacyModelId(combined) === lockedLower;
          }
          const lockedNameLower = (this.config.lockedModelName || "").toLowerCase().trim();
          if (lockedNameLower && typeInfo.name.toLowerCase().trim() === lockedNameLower) {
            return true;
          }
          return false;
        }
        /**
         * Handle user clicking a star icon
         */
        async handleStarClick(typeInfo) {
          if (typeInfo.type === "model") {
            if (this.doesItemMatchLockedModel(typeInfo)) {
              this.config.lockedModel = null;
              this.config.lockedModelName = null;
              this.config.lockedModelTokens = [];
            } else {
              this.config.lockedModel = typeInfo.id;
              this.config.lockedModelName = typeInfo.name;
              this.config.lockedModelTokens = typeInfo.tokens || [];
            }
          } else if (typeInfo.type === "thinking") {
            if (typeInfo.id === "thinking") {
              this.config.lockedThinking = !this.config.lockedThinking;
              this.config.lockedThinkingName = this.config.lockedThinking ? "Extended thinking" : null;
            } else {
              if (this.config.lockedThinking === typeInfo.id) {
                this.config.lockedThinking = null;
                this.config.lockedThinkingName = null;
              } else {
                this.config.lockedThinking = typeInfo.id;
                this.config.lockedThinkingName = typeInfo.name;
              }
            }
          }
          await this.saveConfig(this.config);
          this.updateAllOpenStars();
        }
        /**
         * Update active state of star buttons across all open menus
         */
        updateAllOpenStars() {
          document.querySelectorAll(".tv-model-star-btn").forEach((btn) => {
            const parentItem = btn.closest('gem-menu-item, [data-mode-id], [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], button.mat-mdc-menu-item, .mode-item');
            if (parentItem) {
              this.updateStarState(parentItem);
            }
          });
        }
        /**
         * Refresh visual state of a star button in a menu item
         */
        updateStarState(item, precomputedInfo = null) {
          const starBtn = item.querySelector(":scope > .tv-model-star-btn");
          if (!starBtn) return;
          const info = precomputedInfo || {
            type: starBtn.dataset.itemType,
            id: starBtn.dataset.itemId,
            name: starBtn.dataset.itemName || starBtn.dataset.itemId,
            tooltipName: starBtn.dataset.tooltipName || starBtn.dataset.itemName || starBtn.dataset.itemId,
            tokens: this.safeParseJson(starBtn.dataset.matchTokens, [])
          };
          let isActive = false;
          if (info.type === "model") {
            isActive = this.doesItemMatchLockedModel(info);
          } else if (info.type === "thinking") {
            if (info.id === "thinking") {
              isActive = this.config.lockedThinking === true;
            } else {
              isActive = this.config.lockedThinking === info.id;
            }
          }
          if (isActive) {
            starBtn.classList.add("active");
            starBtn.title = `\u5DF2\u9396\u5B9A\u70BA\u9810\u8A2D\u504F\u597D (${info.tooltipName})`;
          } else {
            starBtn.classList.remove("active");
            starBtn.title = `\u9EDE\u64CA\u9396\u5B9A\u70BA\u9810\u8A2D\u504F\u597D (${info.tooltipName})`;
          }
        }
        // ==========================================
        // 3. Robust DOM Probing & Trigger State
        // ==========================================
        cleanText(el) {
          if (!el) return "";
          const raw = el.innerText || el.textContent || "";
          return raw.replace(/\b(expand_more|expand_less|arrow_drop_down|arrow_drop_up|arrow_right|chevron_right|keyboard_arrow_down|keyboard_arrow_up|chevron_down|chevron_up|more_vert|mic|tune|check|done|lock|lock_outline)\b/gi, "").replace(/[\n\r\t]+/g, " ").trim();
        }
        /**
         * Decode current data-mode-id embedded in trigger button's jslog BardVeMetadataKey (if present)
         */
        extractModeIdFromJslog(el) {
          if (!el) return null;
          try {
            const jslog = el.getAttribute("jslog") || "";
            const match = jslog.match(/BardVeMetadataKey:([A-Za-z0-9+/=_-]+)/);
            if (!match || !match[1]) return null;
            const decoded = atob(match[1].replace(/-/g, "+").replace(/_/g, "/"));
            const parsed = JSON.parse(decoded);
            const findHex = (node) => {
              if (typeof node === "string" && /^[a-f0-9]{12,32}$/i.test(node)) return node;
              if (Array.isArray(node)) {
                for (const child of node) {
                  const res = findHex(child);
                  if (res) return res;
                }
              }
              return null;
            };
            return findHex(parsed);
          } catch {
            return null;
          }
        }
        /**
         * Find Gemini's model trigger dropdown button in DOM
         */
        getModelTriggerButton() {
          const directSelectors = [
            'button[data-test-id="bard-mode-menu-button"]',
            '[data-test-id="bard-mode-menu-button"]',
            "button.input-area-switch",
            'button[data-test-id="model-selector"]',
            '[data-test-id="model-selector"]',
            "bard-mode-switcher button",
            '[class*="mode-switcher"] button',
            '[class*="model-selector"] button',
            "button.mode-pill",
            'button[data-test-id*="model"]'
          ];
          for (const sel of directSelectors) {
            const el = document.querySelector(sel);
            if (el) {
              const btn = el.closest("button") || el;
              if (this.isRealModelButton(btn)) {
                return btn;
              }
            }
          }
          const inputArea = document.querySelector('[role="textbox"], rich-textarea, textarea');
          if (inputArea) {
            const chatContainer = inputArea.closest(
              '.input-area-container, .input-wrapper, [class*="input-area"], [class*="chat-input"], form, main'
            ) || inputArea.parentElement?.parentElement?.parentElement;
            if (chatContainer) {
              const buttons = chatContainer.querySelectorAll('button, [role="button"]');
              for (const btn of buttons) {
                const realBtn = btn.closest("button") || btn;
                if (this.isRealModelButton(realBtn)) {
                  return realBtn;
                }
              }
            }
          }
          return null;
        }
        /**
         * Validate if a button is genuinely the Gemini model trigger button
         */
        isRealModelButton(btn) {
          if (!btn || !(btn instanceof Element)) return false;
          if (btn.closest('nav, aside, mat-sidenav, bard-sidenav, .sidebar, [role="navigation"], .conversation-container')) {
            return false;
          }
          if (btn.id === "thoughtful-voice-btn" || btn.id === "ai-screen-recorder-btn" || btn.id === "ai-pause-btn" || btn.closest(".tv-model-star-btn")) {
            return false;
          }
          if (btn.closest('.speech_dictation_mic_button, [class*="mic-button"], .send-button, .upload-card-button')) {
            return false;
          }
          const testId = btn.getAttribute("data-test-id") || "";
          if (testId === "bard-mode-menu-button" || testId === "model-selector") {
            return true;
          }
          if (btn.classList.contains("input-area-switch") || btn.querySelector('.picker-primary-text, [data-test-id="logo-pill-label-container"]')) {
            return true;
          }
          const cleaned = this.cleanText(btn).toLowerCase();
          const aria = (btn.getAttribute("aria-label") || "").toLowerCase();
          const textAndAria = `${cleaned} ${aria}`;
          const hasMenuPopup = btn.getAttribute("aria-haspopup") === "menu" || btn.getAttribute("aria-haspopup") === "true" || btn.classList.contains("mat-mdc-menu-trigger");
          return hasMenuPopup && (textAndAria.includes("mode picker") || textAndAria.includes("model") || textAndAria.includes("mode") || textAndAria.includes("gemini") || textAndAria.includes("\u6A21\u578B") || textAndAria.includes("pro") || textAndAria.includes("flash") || textAndAria.includes("lite"));
        }
        /**
         * Read current active model & thinking level directly from the trigger button pill
         */
        getTriggerState() {
          const triggerBtn = this.getModelTriggerButton();
          if (!triggerBtn) return null;
          const modeId = this.extractModeIdFromJslog(triggerBtn);
          const primaryEl = triggerBtn.querySelector(".picker-primary-text");
          const secondaryEl = triggerBtn.querySelector(".picker-secondary-text");
          const primaryText = primaryEl ? this.cleanText(primaryEl) : this.cleanText(triggerBtn);
          const secondaryText = secondaryEl ? this.cleanText(secondaryEl) : "";
          const ariaLabel = (triggerBtn.getAttribute("aria-label") || "").trim();
          let thinkingLevel = this.normalizeThinkingLevel(secondaryText);
          if (!thinkingLevel && ariaLabel) {
            const tailMatch = ariaLabel.match(/\b(low|medium|high)\s*$/i);
            if (tailMatch) {
              thinkingLevel = tailMatch[1].toLowerCase();
            }
          }
          this.runtimeState.mainModelId = modeId;
          this.runtimeState.mainModelText = primaryText;
          if (thinkingLevel) {
            this.runtimeState.thinkingLevel = thinkingLevel;
            this.runtimeState.thinkingActive = true;
          }
          return { triggerBtn, modeId, primaryText, secondaryText, thinkingLevel, ariaLabel };
        }
        /**
         * Validate if an overlay/menu container is genuinely the Gemini model dropdown menu
         */
        isRealModelMenuPanel(panel) {
          if (!panel || !(panel instanceof Element)) return false;
          if (panel.matches('[data-test-id="gem-mode-menu"], [data-test-id="bard-mode-desktop-gem-menu"]') || panel.querySelector('[data-test-id="gem-mode-menu"], [data-mode-id], [value="thinking_level"]')) {
            return true;
          }
          if (panel.closest(".submenu-container") || panel.querySelector(".submenu-container")) {
            const text2 = (panel.textContent || "").toLowerCase();
            if (text2.includes("low") && text2.includes("high")) return true;
          }
          const text = (panel.textContent || "").toLowerCase();
          if (text.includes("share conversation") || text.includes("delete") || text.includes("rename") || text.includes("pin")) {
            return false;
          }
          if (panel.querySelector(".mode-title")) {
            return true;
          }
          return text.includes("pro") || text.includes("flash") || text.includes("thinking") || text.includes("\u601D\u8003");
        }
        /**
         * Get currently open active main model menu panel in DOM
         */
        getActiveModelMenuPanel() {
          const directMenu = document.querySelector('gem-menu[data-test-id="gem-mode-menu"][data-visible="true"], [data-test-id="bard-mode-desktop-gem-menu"]');
          if (directMenu && directMenu.isConnected && directMenu.getBoundingClientRect().height > 0) {
            return directMenu;
          }
          const panels = document.querySelectorAll(
            '.cdk-overlay-pane, [role="menu"], .mat-mdc-menu-panel, mat-action-list.gds-mode-switch-menu-list'
          );
          for (const panel of panels) {
            if (panel.closest(".submenu-container")) continue;
            if (this.isRealModelMenuPanel(panel) && panel.isConnected && panel.getBoundingClientRect().height > 0) {
              return panel;
            }
          }
          return null;
        }
        /**
         * Locate a matching main model item inside a menu panel
         */
        findModelElement(menuPanel) {
          if (!menuPanel || !this.config.lockedModel) return null;
          const allItems = menuPanel.querySelectorAll(
            'gem-menu-item, [data-mode-id], [role="menuitemradio"], [role="menuitem"], button.mat-mdc-menu-item, button.bard-mode-list-button, .mode-item'
          );
          for (const item of allItems) {
            const typeInfo = this.identifyMenuItem(item);
            if (typeInfo && typeInfo.type === "model" && this.doesItemMatchLockedModel(typeInfo)) {
              return { item, typeInfo };
            }
          }
          return null;
        }
        /**
         * Locate the "Thinking level ▶" submenu trigger inside the main model menu
         */
        findThinkingSubmenuTrigger(menuPanel) {
          if (!menuPanel) return null;
          const direct = menuPanel.querySelector('gem-menu-item[value="thinking_level"], [value="thinking_level"]');
          if (direct) return direct;
          const triggers = menuPanel.querySelectorAll('gem-menu-item[aria-haspopup="true"], [role="menuitem"][aria-haspopup="true"], [role="menuitem"][aria-haspopup="menu"]');
          for (const el of triggers) {
            const text = (el.textContent || "").toLowerCase();
            if (text.includes("thinking") || text.includes("\u601D\u8003") || text.includes("effort")) {
              return el;
            }
          }
          return null;
        }
        /**
         * Resolve the submenu <gem-menu> controlled by a submenu trigger
         */
        getControlledSubmenu(trigger, menuPanel) {
          if (!trigger) return null;
          const controlsId = trigger.getAttribute("aria-controls");
          if (controlsId) {
            const controlled = document.getElementById(controlsId);
            if (controlled) return controlled;
          }
          return menuPanel?.querySelector('.submenu-container gem-menu, .submenu-container [role="menu"]') || null;
        }
        /**
         * Check whether a submenu element is currently visible and ready for interaction
         */
        isSubmenuVisible(submenu) {
          if (!submenu || !submenu.isConnected) return false;
          const container = submenu.closest(".submenu-container");
          if (container) {
            const containerStyle = window.getComputedStyle(container);
            if (containerStyle.display === "none" || containerStyle.visibility === "hidden") {
              return false;
            }
          }
          if (submenu.getAttribute("data-visible") === "false") return false;
          return this.isElementInteractable(submenu);
        }
        /**
         * Open the nested Thinking Level submenu reliably:
         * 1. Wait for trigger rect to stabilize, hover and dwell (handles hover-intent delay)
         * 2. Re-dwell once if site is still hydrating
         * 3. Only fall back to click or ArrowRight separately so they don't toggle open->closed
         * 4. Once visible, wait for the submenu's bounding box to stop moving before returning
         */
        async openThinkingSubmenu(trigger, menuPanel, maxWaitMs = 2e3) {
          if (!trigger) return null;
          let submenu = this.getControlledSubmenu(trigger, menuPanel);
          if (this.isSubmenuVisible(submenu)) {
            await this.waitForRectStable(submenu, { timeoutMs: 600, settleMs: 60 });
            return submenu;
          }
          await this.waitForRectStable(trigger, { timeoutMs: 700, settleMs: 60 });
          await this.hoverAndDwell(trigger, 280);
          const start = Date.now();
          let retriedHover = false;
          let triedClickFallback = false;
          let triedKeyFallback = false;
          while (Date.now() - start < maxWaitMs) {
            submenu = this.getControlledSubmenu(trigger, menuPanel);
            if (this.isSubmenuVisible(submenu)) {
              await this.waitForRectStable(submenu, { timeoutMs: 700, settleMs: 65 });
              return submenu;
            }
            const elapsed = Date.now() - start;
            if (!retriedHover && elapsed > 380) {
              retriedHover = true;
              await this.hoverAndDwell(trigger, 260);
              continue;
            }
            if (!triedClickFallback && elapsed > 860) {
              triedClickFallback = true;
              this.log("[Submenu] Hover did not open submenu yet; trying calibrated click fallback...");
              this.clickElementLeftBiased(trigger);
              await this.delay(220);
              continue;
            }
            if (!triedKeyFallback && elapsed > 1300) {
              triedKeyFallback = true;
              this.log("[Submenu] Trying ArrowRight keyboard fallback...");
              trigger.focus?.();
              trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", code: "ArrowRight", keyCode: 39, bubbles: true }));
              await this.delay(200);
              continue;
            }
            await this.delay(55);
          }
          submenu = this.getControlledSubmenu(trigger, menuPanel);
          return this.isSubmenuVisible(submenu) ? submenu : null;
        }
        /**
         * Zero-coordinate keyboard selection inside an open Thinking submenu
         */
        async selectThinkingItemByKeyboard(submenuTrigger, submenu, targetItem) {
          if (!targetItem || !targetItem.isConnected) return false;
          const focusable = targetItem.matches('button, [tabindex], [role^="menuitem"]') ? targetItem : targetItem.querySelector('button, [tabindex], [role^="menuitem"]') || targetItem;
          if (!this.isSubmenuVisible(submenu) && submenuTrigger?.isConnected) {
            submenuTrigger.focus?.();
            submenuTrigger.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", code: "ArrowRight", keyCode: 39, bubbles: true }));
            await this.delay(180);
          }
          focusable.focus?.();
          await this.delay(80);
          if (document.activeElement !== focusable && !targetItem.contains(document.activeElement) && submenu?.isConnected) {
            for (let i = 0; i < 6; i++) {
              const active = document.activeElement || submenu;
              active.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", code: "ArrowDown", keyCode: 40, bubbles: true }));
              await this.delay(60);
              if (document.activeElement === focusable || targetItem.contains(document.activeElement)) {
                break;
              }
            }
          }
          const keyTarget = document.activeElement && (document.activeElement === targetItem || targetItem.contains(document.activeElement)) ? document.activeElement : focusable;
          const fireKey = (key, code, keyCode) => {
            const init = { key, code, keyCode, which: keyCode, bubbles: true, cancelable: true, composed: true };
            keyTarget.dispatchEvent(new KeyboardEvent("keydown", init));
            keyTarget.dispatchEvent(new KeyboardEvent("keypress", init));
            keyTarget.dispatchEvent(new KeyboardEvent("keyup", init));
          };
          fireKey("Enter", "Enter", 13);
          await this.delay(140);
          if (this.getActiveModelMenuPanel() && targetItem.isConnected && !this.isItemChecked(targetItem)) {
            fireKey(" ", "Space", 32);
          }
          return true;
        }
        /**
         * Select a Thinking Level inside the nested submenu with tiered strategies:
         * - Attempt 1: Rect-stabilized + elementFromPoint-verified hover & single click
         * - Attempt 2: Extended settle + host-targeted single click
         * - Attempt 3: Zero-coordinate keyboard navigation (ArrowRight -> focus -> Enter/Space)
         */
        async alignSubmenuThinkingLevel(targetLevel, maxAttempts = 3) {
          for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            const preCheck = this.getTriggerState();
            if (typeof targetLevel === "string" && preCheck?.thinkingLevel === targetLevel) {
              this.runtimeState.thinkingLevel = targetLevel;
              this.runtimeState.thinkingActive = true;
              await this.closeMenuCleanly();
              return { status: "already_aligned", switched: false, verified: true };
            }
            const mainMenu = await this.openDropdownMenu(2500);
            if (!mainMenu) {
              this.warn(`[Cycle 2] Attempt ${attempt}/${maxAttempts}: failed to open main model menu.`);
              await this.delay(220);
              continue;
            }
            await this.waitForRectStable(mainMenu, { timeoutMs: 700, settleMs: 60 });
            const submenuTrigger = this.findThinkingSubmenuTrigger(mainMenu);
            if (!submenuTrigger) {
              return { status: "no_submenu_trigger", mainMenu, switched: false, verified: false };
            }
            if (targetLevel === true) {
              this.warn("[Cycle 2] Clearing legacy boolean thinking lock on 3-tier Thinking level menu.");
              await this.saveConfig({ lockedThinking: null, lockedThinkingName: null });
              await this.closeMenuCleanly();
              return { status: "cleared_legacy", switched: false, verified: true };
            }
            let submenu = await this.openThinkingSubmenu(submenuTrigger, mainMenu, 2e3);
            if (!submenu || !this.isSubmenuVisible(submenu)) {
              this.warn(`[Cycle 2] Attempt ${attempt}/${maxAttempts}: thinking submenu did not become visible. Retrying...`);
              await this.closeMenuCleanly();
              await this.delay(260);
              continue;
            }
            let targetItem = this.findThinkingElement(submenu, targetLevel);
            if (!targetItem) {
              await this.delay(180);
              submenu = this.getControlledSubmenu(submenuTrigger, mainMenu);
              targetItem = this.findThinkingElement(submenu || mainMenu, targetLevel);
            }
            if (!targetItem) {
              this.warn(`[Cycle 2] Attempt ${attempt}/${maxAttempts}: thinking item '${targetLevel}' not found in submenu.`);
              await this.closeMenuCleanly();
              await this.delay(240);
              continue;
            }
            if (this.isItemChecked(targetItem)) {
              this.log(`[Cycle 2] Submenu item '${targetLevel}' is already checked.`);
              await this.closeMenuCleanly();
              this.runtimeState.thinkingLevel = targetLevel;
              this.runtimeState.thinkingActive = true;
              return { status: "already_aligned", switched: false, verified: true };
            }
            await this.waitForRectStable(targetItem, { timeoutMs: 800, settleMs: 65 });
            if (attempt < maxAttempts) {
              const dwellMs = attempt === 1 ? 220 : 340;
              this.log(`[Cycle 2] Attempt ${attempt}/${maxAttempts}: hovering (${dwellMs}ms) then calibrated click on '${targetLevel}'...`);
              await this.hoverAndDwell(targetItem, dwellMs);
              if (!targetItem.isConnected || !this.isSubmenuVisible(submenu)) {
                this.warn(`[Cycle 2] Attempt ${attempt}/${maxAttempts}: submenu closed during hover dwell. Retrying...`);
                await this.closeMenuCleanly();
                await this.delay(220);
                continue;
              }
              await this.waitForRectStable(targetItem, { timeoutMs: 350, settleMs: 50 });
              const clickRes = this.clickElementLeftBiased(targetItem, { preferHost: attempt === 2 });
              this.log(
                `[Cycle 2] Attempt ${attempt}/${maxAttempts} click at (${Math.round(clickRes.clientX || 0)}, ${Math.round(clickRes.clientY || 0)}) hitVerified=${clickRes.hitVerified} top=${this.describeElement(clickRes.actualTopEl)}`
              );
            } else {
              this.log(`[Cycle 2] Attempt ${attempt}/${maxAttempts}: using zero-coordinate keyboard route for '${targetLevel}'...`);
              await this.selectThinkingItemByKeyboard(submenuTrigger, submenu, targetItem);
            }
            const verifyStart = Date.now();
            let verified = false;
            let closedNaturally = false;
            while (Date.now() - verifyStart < 1100) {
              const liveState = this.getTriggerState();
              if (liveState?.thinkingLevel === targetLevel) {
                verified = true;
                break;
              }
              if (!this.getActiveModelMenuPanel()) {
                closedNaturally = true;
                await this.delay(240);
                const afterCloseState = this.getTriggerState();
                if (afterCloseState?.thinkingLevel === targetLevel) {
                  verified = true;
                } else if (!afterCloseState?.secondaryText && !afterCloseState?.thinkingLevel) {
                  verified = true;
                }
                break;
              }
              if (targetItem.isConnected && this.isItemChecked(targetItem)) {
                verified = true;
                break;
              }
              await this.delay(60);
            }
            if (verified) {
              this.log(`[Cycle 2] Verified thinking level '${targetLevel}' on attempt ${attempt}.`);
              await this.closeMenuCleanly();
              this.runtimeState.thinkingLevel = targetLevel;
              this.runtimeState.thinkingActive = true;
              return { status: "switched", switched: true, verified: true };
            }
            this.warn(`[Cycle 2] Attempt ${attempt}/${maxAttempts} did not confirm thinking level '${targetLevel}' (closedNaturally=${closedNaturally}). Retrying...`);
            await this.closeMenuCleanly();
            await this.delay(280);
          }
          return { status: "failed", switched: false, verified: false };
        }
        /**
         * Locate a thinking level or legacy switch inside a menu or submenu container
         */
        findThinkingElement(container, targetLevel = null) {
          if (!container) return null;
          const allItems = container.querySelectorAll(
            'gem-menu-item, [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], button.mat-mdc-menu-item, .mode-item'
          );
          for (const item of allItems) {
            const typeInfo = this.identifyMenuItem(item);
            if (typeInfo && typeInfo.type === "thinking") {
              if (!targetLevel || targetLevel === true || targetLevel === "thinking") {
                return item;
              }
              if (typeInfo.id === targetLevel) {
                return item;
              }
            }
          }
          return null;
        }
        /**
         * Check whether a menu item or thinking switch is currently ON / selected
         */
        isItemChecked(item) {
          if (!item) return false;
          if (item.getAttribute("aria-checked") === "true" || item.getAttribute("aria-selected") === "true") {
            return true;
          }
          if (item.classList.contains("selected") || item.classList.contains("checked")) {
            return true;
          }
          const switchEl = item.querySelector('mat-slide-toggle, [role="switch"], .mdc-switch, input[type="checkbox"]');
          if (switchEl) {
            if (switchEl.getAttribute("aria-checked") === "true") return true;
            if (switchEl.classList.contains("mat-mdc-slide-toggle-checked") || switchEl.classList.contains("mdc-switch--selected") || switchEl.classList.contains("mat-checked")) return true;
            const input = switchEl.querySelector("input") || (switchEl.tagName === "INPUT" ? switchEl : null);
            if (input && input.checked) return true;
          }
          const icons = item.querySelectorAll('mat-icon, i, [role="img"], svg');
          for (const icon of icons) {
            if (icon.closest(".tv-model-star-btn")) continue;
            const iconName = (icon.getAttribute("data-mat-icon-name") || icon.getAttribute("fonticon") || icon.textContent || "").trim().toLowerCase();
            if (iconName === "check" || iconName === "done") return true;
          }
          const text = (item.innerText || item.textContent || "").trim();
          if (/^[\u2713\u2714\u2705]/.test(text)) {
            return true;
          }
          return false;
        }
        getClickableThinkingTarget(thinkingItem) {
          if (!thinkingItem) return null;
          const switchEl = thinkingItem.querySelector('button[role="switch"], [role="switch"], mat-slide-toggle button, mat-slide-toggle, .mdc-switch, input[type="checkbox"]');
          return switchEl || thinkingItem;
        }
        /**
         * Open Gemini model dropdown menu reliably with active confirmation & retry
         */
        async openDropdownMenu(maxWaitMs = 2500) {
          const start = Date.now();
          let attempts = 0;
          while (Date.now() - start < maxWaitMs) {
            attempts++;
            const existingPanel = this.getActiveModelMenuPanel();
            if (existingPanel && existingPanel.children.length > 0) {
              await this.delay(100);
              return existingPanel;
            }
            const triggerBtn = this.getModelTriggerButton();
            if (triggerBtn && !triggerBtn.disabled) {
              this.log(`[OpenMenu] Attempt ${attempts}: clicking trigger button...`);
              const realBtn = triggerBtn.closest("button") || triggerBtn;
              realBtn.click();
              const pollStart = Date.now();
              while (Date.now() - pollStart < 350) {
                const panel = this.getActiveModelMenuPanel();
                if (panel && panel.children.length > 0) {
                  await this.delay(100);
                  return panel;
                }
                await this.delay(40);
              }
            } else {
              await this.delay(100);
            }
          }
          this.warn("[OpenMenu] Failed to open menu within timeout:", maxWaitMs);
          return null;
        }
        async waitForMenuToClose(timeoutMs = 1500) {
          const start = Date.now();
          while (Date.now() - start < timeoutMs) {
            if (!this.getActiveModelMenuPanel()) {
              return true;
            }
            await this.delay(40);
          }
          return false;
        }
        async closeMenuCleanly() {
          if (!this.getActiveModelMenuPanel()) return;
          document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", keyCode: 27, bubbles: true }));
          await this.waitForMenuToClose(600);
        }
        // ==========================================
        // 4. State Verification & 0-Delay Gate
        // ==========================================
        /**
         * Check whether the trigger pill currently matches this.config.lockedModel
         */
        isModelCurrentlyActive(triggerState) {
          if (!this.config.lockedModel) return true;
          if (!triggerState) return false;
          const lockedId = String(this.config.lockedModel);
          const isHexModeId = /^[a-f0-9]{12,32}$/i.test(lockedId);
          if (triggerState.modeId && isHexModeId) {
            return triggerState.modeId === lockedId;
          }
          const primaryLower = (triggerState.primaryText || "").toLowerCase().trim();
          const ariaLower = (triggerState.ariaLabel || "").toLowerCase();
          if (primaryLower) {
            const tokens = this.config.lockedModelTokens || [];
            if (tokens.some((t) => t === primaryLower || primaryLower.includes(t) || t.includes(primaryLower))) {
              return true;
            }
            const nameLower = (this.config.lockedModelName || "").toLowerCase().trim();
            if (nameLower && (nameLower === primaryLower || nameLower.includes(primaryLower) || primaryLower.includes(nameLower))) {
              return true;
            }
            if (this.normalizeLegacyModelId(primaryLower) === lockedId.toLowerCase()) {
              return true;
            }
          }
          if (ariaLower && this.config.lockedModelTokens?.length) {
            if (this.config.lockedModelTokens.some((t) => t.length >= 3 && ariaLower.includes(t))) {
              return true;
            }
          }
          return false;
        }
        /**
         * Check if active page state is fully aligned with user lock preferences
         */
        isStateSynced() {
          const hasModelLock = !!this.config.lockedModel;
          const hasThinkingLock = !!this.config.lockedThinking;
          if (!hasModelLock && !hasThinkingLock) {
            return true;
          }
          const triggerState = this.getTriggerState();
          if (!triggerState) {
            return this.runtimeState.isSynced;
          }
          if (hasModelLock && !this.isModelCurrentlyActive(triggerState)) {
            this.runtimeState.isSynced = false;
            return false;
          }
          if (hasThinkingLock) {
            const currentModelKey = triggerState.modeId || triggerState.primaryText || "unknown";
            if (this.runtimeState.thinkingUnsupportedFor === currentModelKey) {
              this.runtimeState.isSynced = true;
              return true;
            }
            if (typeof this.config.lockedThinking === "string") {
              if (triggerState.thinkingLevel) {
                if (triggerState.thinkingLevel !== this.config.lockedThinking) {
                  this.runtimeState.isSynced = false;
                  return false;
                }
              } else if (this.runtimeState.thinkingLevel !== this.config.lockedThinking) {
                this.runtimeState.isSynced = false;
                return false;
              }
            } else {
              if (this.runtimeState.thinkingActive !== true) {
                this.runtimeState.isSynced = false;
                return false;
              }
            }
          }
          this.runtimeState.isSynced = true;
          return true;
        }
        needsInterception() {
          if (this.isBypassSend || this.isHandlingSend) return false;
          if (!this.config.lockedModel && !this.config.lockedThinking) return false;
          if (this.isSwitching) return true;
          return !this.isStateSynced();
        }
        // ==========================================
        // 4.5 Typing Activity Guard (Zero Typing Interruption)
        // ==========================================
        isChatInputNode(node) {
          if (!node || !(node instanceof Element)) return false;
          return node.getAttribute("role") === "textbox" || node.tagName === "TEXTAREA" || node.isContentEditable || !!node.closest('[role="textbox"], rich-textarea');
        }
        getChatInputElement() {
          return document.querySelector('rich-textarea [contenteditable="true"], [role="textbox"], textarea');
        }
        getChatInputText() {
          const el = this.getChatInputElement();
          if (!el) return "";
          const raw = el.tagName === "TEXTAREA" || el.tagName === "INPUT" ? el.value || "" : el.innerText || el.textContent || "";
          return raw.replace(/[\u200B-\u200D\uFEFF]/g, "").trim();
        }
        initTypingTracker() {
          const markTyping = (e) => {
            if (!this.isChatInputNode(e.target)) return;
            if (e.type === "keydown") {
              if (e.key === "Enter" || e.key === "Escape" || e.key === "Tab" || e.ctrlKey || e.metaKey || e.altKey) {
                return;
              }
            }
            this.lastTypingAt = Date.now();
            this.updateDeferredTypingStatus();
          };
          window.addEventListener("compositionstart", (e) => {
            if (this.isChatInputNode(e.target)) {
              this.isUserComposing = true;
              this.lastTypingAt = Date.now();
              this.updateDeferredTypingStatus();
            }
          }, true);
          window.addEventListener("compositionend", (e) => {
            if (this.isChatInputNode(e.target)) {
              this.isUserComposing = false;
              this.lastTypingAt = Date.now();
              this.updateDeferredTypingStatus();
            }
          }, true);
          window.addEventListener("input", markTyping, true);
          window.addEventListener("keydown", markTyping, true);
          window.addEventListener("paste", markTyping, true);
        }
        /**
         * Return true when the user is actively typing, composing IME, drafting text, or recording voice/screen
         */
        isUserTypingOrDrafting() {
          if (this.isUserComposing) return true;
          if (this.getChatInputText().length > 0) return true;
          if (Date.now() - this.lastTypingAt < 3500) return true;
          if (document.querySelector("#thoughtful-voice-btn.recording, #ai-screen-recorder-btn.recording")) return true;
          return false;
        }
        /**
         * Return true whenever proactively opening the dropdown would disturb the user
         */
        isUserActivelyTyping() {
          if (this.isUserTypingOrDrafting()) return true;
          if (this.getActiveModelMenuPanel()) return true;
          return false;
        }
        /**
         * Describe which locked model / thinking level is currently pending alignment
         */
        getPendingLockSummary() {
          const hasModelLock = !!this.config.lockedModel;
          const hasThinkingLock = !!this.config.lockedThinking;
          if (!hasModelLock && !hasThinkingLock) return null;
          const state = this.getTriggerState();
          if (!state) return null;
          const needModel = !!(hasModelLock && !this.isModelCurrentlyActive(state));
          const currentModelKey = state.modeId || state.primaryText || "unknown";
          let needThinking = false;
          if (hasThinkingLock && this.runtimeState.thinkingUnsupportedFor !== currentModelKey) {
            if (typeof this.config.lockedThinking === "string") {
              if (state.thinkingLevel) {
                needThinking = state.thinkingLevel !== this.config.lockedThinking;
              } else {
                needThinking = this.runtimeState.thinkingLevel !== this.config.lockedThinking;
              }
            } else {
              needThinking = this.runtimeState.thinkingActive !== true;
            }
          }
          if (!needModel && !needThinking) return null;
          const modelName = needModel ? this.formatPillModelName(this.config.lockedModelName, this.config.lockedModel) : this.formatPillModelName(state.primaryText);
          const thinkingLabel = needThinking ? this.formatThinkingLabel(this.config.lockedThinking) : null;
          return { needModel, needThinking, modelName, thinkingLabel };
        }
        /**
         * Keep a clear, non-intrusive HUD indicator visible while alignment is deferred for typing
         */
        updateDeferredTypingStatus() {
          if (this.isHandlingSend || this.isSwitching) return;
          const pending = this.getPendingLockSummary();
          if (!pending) {
            this.hasDeferredAlignment = false;
            if (this.isWaitingPillVisible) {
              this.hidePill();
            }
            return;
          }
          if (this.getActiveModelMenuPanel()) {
            if (this.isWaitingPillVisible) {
              this.hidePill();
            }
            return;
          }
          if (this.isUserTypingOrDrafting()) {
            this.hasDeferredAlignment = true;
            this.showPill({
              mode: "waiting",
              action: pending.needModel ? "\u7B49\u5F85\u4F60\u6253\u5B8C\u5B57 \xB7 \u767C\u9001\u6642\u5207\u63DB\u81F3" : "\u7B49\u5F85\u4F60\u6253\u5B8C\u5B57 \xB7 \u767C\u9001\u6642\u5207\u63DB\u601D\u8003",
              modelName: pending.modelName,
              thinkingLabel: pending.thinkingLabel
            });
            return;
          }
          if (this.isWaitingPillVisible) {
            this.hidePill();
          }
          if (this.hasDeferredAlignment) {
            this.hasDeferredAlignment = false;
            this.log("User cleared draft and went idle; running deferred background alignment...");
            this.ensureTargetModelSelected({ fromSend: false });
          }
        }
        /**
         * Periodically reconcile waiting pill visibility (e.g. when draft is cleared or user manually aligns model)
         */
        initWaitingStatusWatcher() {
          if (this.waitingStatusTimer) return;
          this.waitingStatusTimer = setInterval(() => {
            this.updateDeferredTypingStatus();
          }, 700);
        }
        // ==========================================
        // 5. Two-Cycle Multi-Level Switching Pipeline
        // ==========================================
        /**
         * Ensure target model (Cycle 1) and Thinking Level submenu (Cycle 2) are aligned.
         * When `fromSend` is false (proactive background check), aborts immediately if the user starts typing.
         */
        async ensureTargetModelSelected({ fromSend = false } = {}) {
          if (this.activeSwitchPromise) {
            return this.activeSwitchPromise;
          }
          const run = async () => {
            this.isSwitching = true;
            const result = {
              switchedModel: false,
              switchedThinking: false,
              thinkingFailed: false,
              modelMissing: false,
              missingModelLabel: null,
              abortedForTyping: false
            };
            try {
              if (!fromSend && this.isUserActivelyTyping()) {
                result.abortedForTyping = true;
                this.runtimeState.isSynced = false;
                this.log("Deferring proactive alignment until send (user is typing/composing).");
                return result;
              }
              this.log(`Executing model & thinking alignment pipeline (fromSend=${fromSend}). Config:`, this.config);
              const initialState = this.getTriggerState();
              const needMainSwitch = !!(this.config.lockedModel && !this.isModelCurrentlyActive(initialState));
              if (needMainSwitch) {
                if (!fromSend && this.isUserActivelyTyping()) {
                  result.abortedForTyping = true;
                  this.runtimeState.isSynced = false;
                  return result;
                }
                this.log(`[Cycle 1] Switching main model to ${this.config.lockedModelName || this.config.lockedModel}...`);
                const menuPanel = await this.openDropdownMenu(2e3);
                if (menuPanel) {
                  await this.waitForRectStable(menuPanel, { timeoutMs: 600, settleMs: 60 });
                  const match = this.findModelElement(menuPanel);
                  if (match) {
                    if (!this.isItemChecked(match.item)) {
                      this.log("[Cycle 1] Hovering & clicking target model item:", match.typeInfo.name);
                      await this.waitForRectStable(match.item, { timeoutMs: 600, settleMs: 60 });
                      await this.hoverAndDwell(match.item, 140);
                      this.clickElementLeftBiased(match.item);
                      await this.waitForMenuToClose(1500);
                      await this.delay(380);
                      this.runtimeState.thinkingUnsupportedFor = null;
                      result.switchedModel = true;
                    } else {
                      this.log("[Cycle 1] Target model already selected in menu.");
                      if (!this.config.lockedThinking) {
                        await this.closeMenuCleanly();
                      }
                    }
                  } else {
                    const staleLabel = this.formatPillModelName(this.config.lockedModelName, this.config.lockedModel) || String(this.config.lockedModel);
                    this.warn("[Cycle 1] Locked model not found in dropdown:", staleLabel);
                    result.modelMissing = true;
                    result.missingModelLabel = staleLabel;
                    const hasModernModes = menuPanel.querySelectorAll("[data-mode-id]").length > 0;
                    if (hasModernModes) {
                      this.warn(`[Cycle 1] Clearing obsolete lockedModel '${this.config.lockedModel}' so future sends won't misfire.`);
                      await this.saveConfig({
                        lockedModel: null,
                        lockedModelName: null,
                        lockedModelTokens: []
                      });
                    }
                    if (!this.config.lockedThinking) {
                      await this.closeMenuCleanly();
                    }
                  }
                }
              }
              if (this.config.lockedThinking) {
                if (!fromSend && this.isUserActivelyTyping()) {
                  result.abortedForTyping = true;
                  this.runtimeState.isSynced = false;
                  return result;
                }
                const postModelState = this.getTriggerState();
                const targetLevel = this.config.lockedThinking;
                if (typeof targetLevel === "string" && postModelState?.thinkingLevel === targetLevel) {
                  this.log(`[Cycle 2] Trigger pill already at thinking level '${targetLevel}'. Skipping menu.`);
                  await this.closeMenuCleanly();
                  this.runtimeState.thinkingLevel = targetLevel;
                  this.runtimeState.thinkingActive = true;
                } else {
                  this.log("[Cycle 2] Aligning Thinking Level with hover-dwell & verification...", targetLevel);
                  const submenuResult = await this.alignSubmenuThinkingLevel(targetLevel, 3);
                  if (submenuResult.status === "switched") {
                    result.switchedThinking = true;
                  } else if (submenuResult.status === "no_submenu_trigger") {
                    const mainMenu = submenuResult.mainMenu;
                    const flatItem = this.findThinkingElement(mainMenu, targetLevel);
                    if (flatItem) {
                      if (!this.isItemChecked(flatItem)) {
                        const target = this.getClickableThinkingTarget(flatItem);
                        await this.waitForElementInteractable(target, 500);
                        await this.hoverAndDwell(target, 200);
                        this.clickElementLeftBiased(target);
                        await this.waitForMenuToClose(1200);
                        await this.delay(220);
                        result.switchedThinking = true;
                      } else {
                        await this.closeMenuCleanly();
                      }
                      this.runtimeState.thinkingLevel = typeof targetLevel === "string" ? targetLevel : "high";
                      this.runtimeState.thinkingActive = true;
                    } else {
                      const currentModelKey = postModelState?.modeId || postModelState?.primaryText || "unknown";
                      this.runtimeState.thinkingUnsupportedFor = currentModelKey;
                      this.log(`[Cycle 2] Current model (${currentModelKey}) does not expose thinking level. Closing menu.`);
                      await this.closeMenuCleanly();
                    }
                  } else if (submenuResult.status === "failed") {
                    result.thinkingFailed = true;
                    this.warn(`[Cycle 2] Could not confirm thinking level '${targetLevel}' after retries.`);
                  }
                  await this.closeMenuCleanly();
                }
              }
              this.runtimeState.isSynced = !result.thinkingFailed;
              if (fromSend) {
                const chatInput = this.getChatInputElement();
                chatInput?.focus?.();
              }
              this.log("Model & thinking alignment completed.", result);
              return result;
            } catch (e) {
              this.error("Error during model switch:", e);
              return result;
            } finally {
              this.isSwitching = false;
              this.activeSwitchPromise = null;
              if (result.abortedForTyping) {
                this.updateDeferredTypingStatus();
              }
            }
          };
          this.activeSwitchPromise = run();
          return this.activeSwitchPromise;
        }
        // ==========================================
        // 6. Zero-Delay Send Interceptor (Safety Guard)
        // ==========================================
        getSendButton() {
          const selectors = [
            'button[aria-label*="Send" i]',
            'button[aria-label*="\u767C\u9001" i]',
            'button[aria-label*="\u50B3\u9001" i]',
            'button[aria-label*="Submit" i]',
            ".send-button",
            "button.send-button-container",
            'button[mattooltip*="Send" i]'
          ];
          for (const sel of selectors) {
            const btn = document.querySelector(sel);
            if (btn && !btn.disabled && btn.offsetParent !== null) {
              return btn;
            }
          }
          return null;
        }
        initSendInterceptor() {
          window.addEventListener("keydown", async (e) => {
            if (e.key !== "Enter" || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) {
              return;
            }
            if (!this.isChatInputNode(e.target)) return;
            if (!this.getChatInputText() && !this.getSendButton()) return;
            if (!this.needsInterception()) return;
            this.log("Send (Enter) intercepted: model alignment required before dispatch...");
            e.preventDefault();
            e.stopImmediatePropagation();
            e.stopPropagation();
            await this.executeInterceptedSend();
          }, true);
          window.addEventListener("click", async (e) => {
            if (!this.needsInterception()) return;
            const sendBtn = this.getSendButton();
            const isSendClick = sendBtn && (e.target === sendBtn || sendBtn.contains(e.target)) || e.target instanceof Element && !!e.target.closest('button[aria-label*="Send" i], button[aria-label*="\u767C\u9001" i], button[aria-label*="\u50B3\u9001" i], button.send-button');
            if (!isSendClick) return;
            this.log("Send (Click) intercepted: model alignment required before dispatch...");
            e.preventDefault();
            e.stopImmediatePropagation();
            e.stopPropagation();
            await this.executeInterceptedSend();
          }, true);
        }
        formatPillModelName(rawName, rawId = null) {
          const clean = (rawName || "").replace(/^Gemini\s+/i, "").trim();
          if (clean && !/^[a-f0-9]{12,32}$/i.test(clean)) {
            return clean;
          }
          const idStr = (rawId || "").trim();
          if (idStr && !/^[a-f0-9]{12,32}$/i.test(idStr)) {
            return idStr.charAt(0).toUpperCase() + idStr.slice(1);
          }
          return null;
        }
        formatThinkingLabel(level) {
          if (!level) return null;
          if (typeof level === "string") {
            return level.charAt(0).toUpperCase() + level.slice(1);
          }
          return "Extended Thinking";
        }
        async executeInterceptedSend() {
          if (this.isHandlingSend) return;
          this.isHandlingSend = true;
          try {
            const beforeState = this.getTriggerState();
            const needModel = !!(this.config.lockedModel && !this.isModelCurrentlyActive(beforeState));
            const needThinking = !!(this.config.lockedThinking && !(typeof this.config.lockedThinking === "string" && beforeState?.thinkingLevel === this.config.lockedThinking));
            const targetModelLabel = needModel ? this.formatPillModelName(this.config.lockedModelName, this.config.lockedModel) : this.formatPillModelName(beforeState?.primaryText);
            const targetThinkingLabel = needThinking ? this.formatThinkingLabel(this.config.lockedThinking) : null;
            this.hasDeferredAlignment = false;
            this.showPill({
              mode: "switching",
              action: needModel ? "\u5207\u63DB\u81F3" : needThinking ? "\u5207\u63DB\u601D\u8003" : "\u6E96\u5099\u767C\u9001",
              modelName: targetModelLabel,
              thinkingLabel: targetThinkingLabel
            });
            if (this.activeSwitchPromise) {
              await this.activeSwitchPromise;
            }
            let switchResult = null;
            if (!this.isStateSynced()) {
              switchResult = await this.ensureTargetModelSelected({ fromSend: true });
            }
            const afterState = this.getTriggerState();
            const actualModel = this.formatPillModelName(afterState?.primaryText) || this.formatPillModelName(this.config.lockedModelName);
            const actualThinking = afterState?.thinkingLevel ? this.formatThinkingLabel(afterState.thinkingLevel) : null;
            if (switchResult?.modelMissing) {
              this.showPill({
                mode: "switching",
                action: "\u5DF2\u7565\u904E\u820A\u9396\u5B9A\uFF0C\u4F7F\u7528",
                modelName: actualModel || "\u76EE\u524D\u6A21\u578B",
                thinkingLabel: actualThinking
              });
              await this.delay(450);
            } else if (switchResult?.thinkingFailed) {
              this.showPill({
                mode: "switching",
                action: "\u601D\u8003\u7B49\u7D1A\u672A\u80FD\u78BA\u8A8D\uFF0C\u4F7F\u7528",
                modelName: actualModel || "\u76EE\u524D\u6A21\u578B",
                thinkingLabel: actualThinking
              });
              await this.delay(500);
            } else if (actualModel || actualThinking) {
              this.showPill({
                mode: "switching",
                action: "\u767C\u9001\u4E2D",
                modelName: actualModel,
                thinkingLabel: actualThinking
              });
              await this.delay(160);
            } else {
              await this.delay(100);
            }
            this.hidePill();
            this.isBypassSend = true;
            try {
              const sendBtn = this.getSendButton();
              if (sendBtn) {
                this.log("Dispatching formal send button click...");
                sendBtn.click();
              } else {
                const textbox = this.getChatInputElement();
                textbox?.focus?.();
              }
            } finally {
              setTimeout(() => {
                this.isBypassSend = false;
              }, 350);
            }
          } finally {
            this.isHandlingSend = false;
          }
        }
        // ==========================================
        // 7. Background Proactive Alignment & Route Watcher
        // ==========================================
        /**
         * Proactively align on initial load ONLY when user is idle (never interrupts typing)
         */
        initProactiveCheck() {
          let attempts = 0;
          const interval = setInterval(async () => {
            attempts++;
            const hasLock = !!this.config.lockedModel || !!this.config.lockedThinking;
            if (attempts > 20 || !hasLock) {
              clearInterval(interval);
              return;
            }
            if (this.isUserActivelyTyping()) {
              clearInterval(interval);
              this.log("User is typing on load; deferring model alignment until Send.");
              this.updateDeferredTypingStatus();
              return;
            }
            const triggerBtn = this.getModelTriggerButton();
            if (triggerBtn) {
              clearInterval(interval);
              if (!this.isStateSynced() && !this.isUserActivelyTyping()) {
                this.log("Proactively aligning model in background on idle page load...");
                await this.ensureTargetModelSelected({ fromSend: false });
              } else {
                this.updateDeferredTypingStatus();
              }
            }
          }, 300);
        }
        /**
         * Watch SPA route changes; only align proactively when user is idle (never interrupts typing)
         */
        initRouteWatcher() {
          let lastUrl = window.location.href;
          setInterval(() => {
            const currentUrl = window.location.href;
            if (currentUrl !== lastUrl) {
              lastUrl = currentUrl;
              this.runtimeState.isSynced = false;
              this.runtimeState.thinkingUnsupportedFor = null;
              const hasLock = !!this.config.lockedModel || !!this.config.lockedThinking;
              if (hasLock) {
                setTimeout(() => {
                  if (!this.isStateSynced() && !this.isUserActivelyTyping()) {
                    this.ensureTargetModelSelected({ fromSend: false });
                  } else {
                    this.updateDeferredTypingStatus();
                  }
                }, 450);
              }
            }
          }, 600);
        }
        // ==========================================
        // 8. Dynamic Island Minimalist HUD
        // ==========================================
        isDarkTheme() {
          if (document.documentElement.classList.contains("dark-theme") || document.body.classList.contains("dark-theme")) return true;
          if (document.documentElement.getAttribute("data-theme") === "dark" || document.body.getAttribute("data-theme") === "dark") return true;
          if (document.documentElement.classList.contains("light-theme") || document.body.classList.contains("light-theme")) return false;
          if (document.documentElement.getAttribute("data-theme") === "light" || document.body.getAttribute("data-theme") === "light") return false;
          try {
            const bg = window.getComputedStyle(document.body).backgroundColor;
            const rgb = bg.match(/\d+/g);
            if (rgb && rgb.length >= 3) {
              const luminance = 0.299 * +rgb[0] + 0.587 * +rgb[1] + 0.114 * +rgb[2];
              return luminance < 128;
            }
          } catch (e) {
          }
          return !(window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches);
        }
        syncTheme() {
          if (!this.pillEl) return;
          const isDark = this.isDarkTheme();
          this.pillEl.classList.toggle("tv-theme-dark", isDark);
          this.pillEl.classList.toggle("tv-theme-light", !isDark);
        }
        createPill() {
          if (document.getElementById("tv-gemini-lock-pill")) return;
          const pill = document.createElement("div");
          pill.id = "tv-gemini-lock-pill";
          pill.className = "tv-lock-pill";
          pill.innerHTML = `
            <div class="tv-island-indicator">
                <svg class="tv-island-sparkle" viewBox="0 0 24 24" fill="none">
                    <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" fill="currentColor"/>
                </svg>
                <span class="tv-island-dot"></span>
                <div class="tv-island-pulse-ring"></div>
            </div>
            <div class="tv-island-label">
                <span class="tv-island-model">Gemini</span>
            </div>
        `;
          document.body.appendChild(pill);
          this.pillEl = pill;
        }
        escapeHtml(str) {
          return String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
        }
        showPill(optsOrModel, legacyThinking = null) {
          if (!this.pillEl) this.createPill();
          this.syncTheme();
          const opts = optsOrModel && typeof optsOrModel === "object" ? optsOrModel : {
            mode: "switching",
            action: "\u5207\u63DB\u81F3",
            modelName: this.formatPillModelName(optsOrModel),
            thinkingLabel: this.formatThinkingLabel(legacyThinking)
          };
          const mode = opts.mode || "switching";
          const isWaiting = mode === "waiting";
          const signature = `${mode}|${opts.action || ""}|${opts.modelName || ""}|${opts.thinkingLabel || ""}`;
          if (this.pillEl?.classList.contains("show") && this.lastPillSignature === signature) {
            return;
          }
          this.lastPillSignature = signature;
          this.pillEl?.classList.toggle("tv-pill-waiting", isWaiting);
          this.isWaitingPillVisible = isWaiting;
          const labelEl = this.pillEl?.querySelector(".tv-island-label");
          if (labelEl) {
            let html = "";
            if (opts.action) {
              html += `<span class="tv-island-action">${this.escapeHtml(opts.action)}</span>`;
            }
            if (opts.modelName) {
              html += `<span class="tv-island-model">${this.escapeHtml(opts.modelName)}</span>`;
            }
            if (opts.thinkingLabel) {
              if (opts.modelName) {
                html += `<span class="tv-island-divider">\xB7</span>`;
              }
              html += `<span class="tv-island-tag">Thinking ${this.escapeHtml(opts.thinkingLabel)}</span>`;
            }
            if (!html) {
              html = `<span class="tv-island-model">\u5C0D\u9F4A\u6A21\u578B\u4E2D</span>`;
            }
            labelEl.innerHTML = html;
          }
          this.pillEl?.classList.add("show");
        }
        hidePill() {
          this.isWaitingPillVisible = false;
          this.lastPillSignature = "";
          if (this.pillEl) {
            this.pillEl.classList.remove("show", "tv-pill-waiting");
          }
        }
        initCapsuleResponsiveness() {
          const checkCapsule = () => {
            const triggerBtn = this.getModelTriggerButton();
            if (!triggerBtn) return;
            const inputContainer = triggerBtn.closest('.input-area-container, [class*="input-area"], form, main');
            const containerWidth = inputContainer ? inputContainer.getBoundingClientRect().width : window.innerWidth;
            const isCompact = containerWidth > 0 && containerWidth < 760;
            triggerBtn.classList.toggle("tv-compact-capsule", isCompact);
          };
          window.addEventListener("resize", checkCapsule, { passive: true });
          setInterval(checkCapsule, 1500);
        }
        delay(ms) {
          return new Promise((resolve) => setTimeout(resolve, ms));
        }
      };
    }
  });

  // src/content/strategies/gemini.js
  var GeminiStrategy;
  var init_gemini = __esm({
    "src/content/strategies/gemini.js"() {
      init_base_strategy();
      init_gemini_model_manager();
      GeminiStrategy = class extends BaseStrategy {
        constructor() {
          super("Gemini");
          this.modelManager = new GeminiModelManager();
          this.modelManager.init();
        }
        // ========== Helper Methods ==========
        /**
         * Check if an element is inside navigation/sidebar or a temporary popup.
         * Prevents matching sidebar conversation items whose titles contain "mic" or "voice"
         * (e.g., a chat titled "Thoughtful-Voice ...").
         * NOTE: Must never match document.body (which carries classes like "chat-app-side-nav-open"
         * and "sidenav-mavatar-migration-enabled").
         * @param {HTMLElement} element
         * @returns {boolean}
         */
        _isExcludedElement(element) {
          if (!element || !(element instanceof Element)) return true;
          if (this._isTemporaryPopup(element)) return true;
          const excludedSelector = [
            "bard-sidenav",
            "side-navigation-content",
            "side-nav-action-button",
            "conversations-list",
            "conversation-list-item",
            ".conversation-items-container",
            ".conversations-container",
            '[data-test-id="actions-menu-button"]',
            "nav",
            "aside",
            '[role="navigation"]'
          ].join(", ");
          const excludedAncestor = element.closest(excludedSelector);
          return Boolean(
            excludedAncestor && excludedAncestor !== document.body && excludedAncestor !== document.documentElement
          );
        }
        /**
         * Find the prompt input container so button lookups stay strictly inside the chat input box
         * @returns {HTMLElement|null}
         */
        _getInputContainer() {
          const inputArea = this.getInputElement();
          if (inputArea) {
            const container = inputArea.closest(
              ".text-input-field, fieldset.input-area-fieldset, .input-area, input-area-v2, .input-area-container, input-container, fieldset, form"
            );
            if (container && !this._isExcludedElement(container) && container.querySelector("button")) {
              return container;
            }
            const buttonAncestor = this._findParent(inputArea, (el) => {
              if (this._isExcludedElement(el)) return false;
              if (el === document.body || el === document.documentElement) return false;
              return el.querySelectorAll("button").length >= 1;
            }, 8);
            if (buttonAncestor) {
              return buttonAncestor;
            }
          }
          const directContainer = document.querySelector(
            ".text-input-field, fieldset.input-area-fieldset, .input-area, input-area-v2, .input-area-container, input-container"
          );
          if (directContainer && !this._isExcludedElement(directContainer)) {
            return directContainer;
          }
          return null;
        }
        /**
         * Find the first non-excluded element matching selectors in strict priority order
         * (Unlike comma-separated querySelector, earlier selectors always take precedence over DOM order)
         * @param {ParentNode} root
         * @param {string[]} selectors
         * @returns {HTMLElement|null}
         */
        _queryFirstValid(root, selectors) {
          if (!root) return null;
          for (const selector of selectors) {
            const matches = root.querySelectorAll(selector);
            for (const el of matches) {
              if (!this._isExcludedElement(el)) {
                return el;
              }
            }
          }
          return null;
        }
        // ========== Required Implementations ==========
        async waitForDOM() {
          return new Promise((resolve) => {
            const check = () => {
              if (this.getInjectionTarget() || this.getInputElement()) {
                console.log("Thoughtful Voice: Gemini DOM elements ready for injection");
                resolve();
                return;
              }
              setTimeout(check, 500);
            };
            check();
          });
        }
        getInjectionTarget() {
          if (this._hasOverlayHost()) {
            return null;
          }
          const inputContainer = this._getInputContainer();
          const searchRoot = inputContainer || document.querySelector("main, chat-window") || document;
          const trailingActions = this._queryFirstValid(searchRoot, [
            ".trailing-actions-wrapper"
          ]);
          if (trailingActions) {
            const modelPicker = trailingActions.querySelector(
              ":scope > .model-picker-container, :scope > bard-mode-switcher"
            );
            return {
              container: trailingActions,
              insertBefore: modelPicker || trailingActions.firstElementChild || null
            };
          }
          const modelPickerFallback = this._queryFirstValid(searchRoot, [
            ".model-picker-container",
            "bard-mode-switcher"
          ]);
          if (modelPickerFallback?.parentElement && !this._isExcludedElement(modelPickerFallback.parentElement)) {
            return {
              container: modelPickerFallback.parentElement,
              insertBefore: modelPickerFallback
            };
          }
          const toolsContainer = this._queryFirstValid(searchRoot, [".toolbox-drawer-button-container"]);
          if (toolsContainer?.parentElement && !this._isExcludedElement(toolsContainer.parentElement)) {
            return {
              container: toolsContainer.parentElement,
              insertBefore: toolsContainer.nextSibling
            };
          }
          const actionButtonsRow = this._queryFirstValid(searchRoot, [
            '[class*="action-button-row"]',
            '[class*="input-area-tools"]',
            ".input-buttons-wrapper-bottom",
            ".leading-actions-wrapper"
          ]);
          if (actionButtonsRow) {
            return {
              container: actionButtonsRow,
              insertBefore: null
            };
          }
          let micButton = this._queryFirstValid(searchRoot, [
            ".speech_dictation_mic_button",
            'button[class*="mic-button"]',
            'gem-icon-button[class*="mic-button"]'
          ]);
          if (!micButton && inputContainer) {
            micButton = this._queryFirstValid(inputContainer, [
              'button[aria-label*="dictate" i]',
              'button[aria-label*="microphone" i]',
              'button[aria-label*="mic" i]',
              'button[aria-label*="\u9EA5\u514B\u98A8"]',
              'button[aria-label*="\u9EA6\u514B\u98CE"]',
              'button[aria-label*="voice" i]',
              'button[aria-label*="\u8A9E\u97F3"]',
              'button[aria-label*="\u8BED\u97F3"]'
            ]);
          }
          if (micButton?.parentElement && !this._isExcludedElement(micButton.parentElement)) {
            return {
              container: micButton.parentElement,
              insertBefore: micButton
            };
          }
          const uploadButtons = searchRoot.querySelectorAll('.upload-card-button, [class*="upload-button"]');
          for (const btn of uploadButtons) {
            if (!this._isExcludedElement(btn)) {
              const parent = this._findParent(btn, (el) => {
                if (this._isExcludedElement(el)) return false;
                const buttonChildren = el.querySelectorAll('button, [role="button"]');
                return buttonChildren.length > 1;
              });
              if (parent && !this._isExcludedElement(parent)) {
                return { container: parent, insertBefore: null };
              }
              if (btn.parentElement && !this._isExcludedElement(btn.parentElement)) {
                return { container: btn.parentElement, insertBefore: null };
              }
            }
          }
          const inputArea = this.getInputElement();
          if (inputArea?.parentElement && !this._isExcludedElement(inputArea)) {
            const target = inputContainer || inputArea.closest('.input-area-container, .input-wrapper, rich-textarea, [class*="input-area"]') || inputArea.parentElement.parentElement;
            if (target && !this._isExcludedElement(target)) {
              return { container: target, insertBefore: null };
            }
          }
          return null;
        }
        getInputElement() {
          return this._queryFirstValid(document, [
            'rich-textarea [role="textbox"]',
            'input-area-v2 [role="textbox"]',
            '.input-area [role="textbox"]',
            '[role="textbox"][contenteditable="true"]',
            '[role="textbox"]'
          ]);
        }
        // ========== Optional Overrides ==========
        getUploadStrategies() {
          return ["paste", "dragAndDrop"];
        }
        getDropZone() {
          return this.getInputElement() || document.body;
        }
      };
    }
  });

  // src/content/strategies/chatgpt.js
  var ChatGPTStrategy;
  var init_chatgpt = __esm({
    "src/content/strategies/chatgpt.js"() {
      init_base_strategy();
      ChatGPTStrategy = class extends BaseStrategy {
        constructor() {
          super("ChatGPT");
        }
        // ========== Required Implementations ==========
        async waitForDOM() {
          return new Promise((resolve) => {
            const check = () => {
              if (document.getElementById("prompt-textarea")) {
                console.log("Thoughtful Voice: ChatGPT prompt textarea found");
                resolve();
              } else {
                setTimeout(check, 500);
              }
            };
            check();
          });
        }
        getInjectionTarget() {
          if (this._hasOverlayHost()) {
            return null;
          }
          console.log("Thoughtful Voice: Looking for ChatGPT injection target...");
          const attachCandidates = [
            document.querySelector('button[aria-label="Attach files"]'),
            document.querySelector('button[aria-label="Add photos"]'),
            ...Array.from(document.querySelectorAll("button")).filter((b) => b.innerText?.includes("Attach"))
          ];
          const attachButton = attachCandidates.find((b) => b?.parentElement && !this._isTemporaryPopup(b));
          if (attachButton?.parentElement && !this._isTemporaryPopup(attachButton.parentElement)) {
            console.log("Thoughtful Voice: Found attach button, aria-label:", attachButton.getAttribute("aria-label"));
            return {
              container: attachButton.parentElement,
              insertBefore: attachButton
              // Insert before the attach button
            };
          }
          const buttonRow = document.querySelector(".flex.min-w-fit.items-center");
          if (buttonRow && !this._isTemporaryPopup(buttonRow)) {
            const firstButton = buttonRow.querySelector("button");
            if (firstButton) {
              console.log("Thoughtful Voice: Found button row container");
              return {
                container: buttonRow,
                insertBefore: firstButton
              };
            }
          }
          const textarea = document.getElementById("prompt-textarea");
          if (textarea && !this._isTemporaryPopup(textarea)) {
            const inputWrapper = textarea.closest(".flex.items-end");
            if (inputWrapper && !this._isTemporaryPopup(inputWrapper)) {
              const firstButton = inputWrapper.querySelector("button");
              if (firstButton) {
                console.log("Thoughtful Voice: Found input wrapper with buttons");
                return {
                  container: inputWrapper,
                  insertBefore: firstButton.nextSibling
                };
              }
            }
          }
          console.warn("Thoughtful Voice: No suitable injection target found for ChatGPT");
          return null;
        }
        getInputElement() {
          return document.getElementById("prompt-textarea");
        }
        // ========== Optional Overrides ==========
        getUploadStrategies() {
          return ["paste"];
        }
      };
    }
  });

  // src/content/strategies/ai-studio.js
  var AIStudioStrategy;
  var init_ai_studio = __esm({
    "src/content/strategies/ai-studio.js"() {
      init_base_strategy();
      AIStudioStrategy = class extends BaseStrategy {
        constructor() {
          super("AI Studio");
        }
        // ========== Required Implementations ==========
        async waitForDOM() {
          return new Promise((resolve) => {
            const check = () => {
              const insertButton = document.querySelector('button[aria-label="Insert images, videos, audio, or files"]');
              const textarea = document.querySelector("textarea");
              if (insertButton || textarea) {
                console.log("Thoughtful Voice: AI Studio page elements found, ready to inject");
                resolve();
              } else {
                setTimeout(check, 500);
              }
            };
            check();
          });
        }
        getInjectionTarget() {
          console.log("Thoughtful Voice: Looking for AI Studio injection target...");
          const insertButton = document.querySelector('button[aria-label="Insert images, videos, audio, or files"]');
          if (insertButton && !this._isTemporaryPopup(insertButton)) {
            console.log("Thoughtful Voice: Found Insert button");
            const insertButtonWrapper = insertButton.parentElement;
            if (insertButtonWrapper?.parentElement && !this._isTemporaryPopup(insertButtonWrapper.parentElement)) {
              console.log("Thoughtful Voice: Injecting at Insert button wrapper level");
              return {
                container: insertButtonWrapper.parentElement,
                insertBefore: insertButtonWrapper.nextElementSibling
              };
            }
          }
          const textarea = document.querySelector('textarea[aria-label="Enter a prompt"], textarea');
          if (textarea && !this._isTemporaryPopup(textarea)) {
            console.log("Thoughtful Voice: Fallback to textarea area");
            const container = this._findParent(textarea, (el) => {
              if (this._isTemporaryPopup(el)) return false;
              const buttons = el.querySelectorAll("button");
              return buttons.length > 1;
            });
            if (container && !this._isTemporaryPopup(container)) {
              const runButton = Array.from(container.querySelectorAll("button")).find(
                (btn) => btn.textContent?.includes("Run")
              );
              return {
                container,
                insertBefore: runButton || null
              };
            }
            if (textarea.parentElement && !this._isTemporaryPopup(textarea.parentElement)) {
              return {
                container: textarea.parentElement,
                insertBefore: null
              };
            }
          }
          console.warn("Thoughtful Voice: No suitable injection target found for AI Studio");
          return null;
        }
        getInputElement() {
          return document.querySelector('textarea[aria-label="Enter a prompt"], textarea[placeholder*="prompt" i], textarea');
        }
        // ========== Optional Overrides ==========
        getUploadStrategies() {
          return ["fileInput", "paste", "dragAndDrop"];
        }
        getDropZone() {
          return document.querySelector('textarea, [class*="prompt" i], .input-area') || document.body;
        }
      };
    }
  });

  // src/content/strategies/perplexity.js
  var PerplexityStrategy;
  var init_perplexity = __esm({
    "src/content/strategies/perplexity.js"() {
      init_base_strategy();
      PerplexityStrategy = class extends BaseStrategy {
        constructor() {
          super("Perplexity");
        }
        // ========== Required Implementations ==========
        async waitForDOM() {
          return new Promise((resolve) => {
            const check = () => {
              const input = document.getElementById("ask-input") || document.querySelector('[role="textbox"]');
              const attachButton = document.querySelector('button[aria-label*="Attach"]');
              if (input && attachButton) {
                console.log("Thoughtful Voice: Perplexity DOM ready (found input and attach button)");
                resolve();
              } else if (input && document.readyState === "complete") {
                console.log("Thoughtful Voice: Perplexity input found but toolbar search continuing...");
                resolve();
              } else {
                setTimeout(check, 500);
              }
            };
            check();
          });
        }
        getInjectionTarget() {
          console.log("Thoughtful Voice: Looking for Perplexity injection target...");
          const input = this.getInputElement();
          if (!input || this._isTemporaryPopup(input)) return null;
          const container = input.closest('div.bg-raised, div.border, .rounded-2xl, [class*="SearchBox"]');
          const attachParent = document.querySelector('button[aria-label*="Attach"]')?.parentElement;
          const rightGroupCandidate = container?.querySelector(".justify-self-end.col-start-3, .col-start-3.justify-self-end") || document.querySelector(".justify-self-end.col-start-3, .col-start-3.justify-self-end") || attachParent;
          const rightGroup = rightGroupCandidate && !this._isTemporaryPopup(rightGroupCandidate) ? rightGroupCandidate : null;
          if (rightGroup) {
            console.log("Thoughtful Voice: Found Perplexity right group, injecting at the start");
            let wrapper = rightGroup.querySelector("#thoughtful-voice-perplexity-wrapper");
            if (!wrapper) {
              wrapper = document.createElement("div");
              wrapper.id = "thoughtful-voice-perplexity-wrapper";
              wrapper.className = "flex items-center gap-1.5 mr-1";
              wrapper.style.display = "contents";
              rightGroup.prepend(wrapper);
            }
            return {
              container: wrapper,
              insertBefore: null
            };
          }
          console.warn("Thoughtful Voice: No injection target found for Perplexity");
          return null;
        }
        getInputElement() {
          return document.getElementById("ask-input") || document.querySelector('[role="textbox"]');
        }
        // ========== Optional Overrides ==========
        getUploadStrategies() {
          return ["paste", "dragAndDrop"];
        }
        getDropZone() {
          const inputEl = this.getInputElement();
          if (inputEl) {
            return inputEl.closest(".bg-raised, .border") || inputEl;
          }
          return document.body;
        }
      };
    }
  });

  // src/content/strategies/poe.js
  var PoeStrategy;
  var init_poe = __esm({
    "src/content/strategies/poe.js"() {
      init_base_strategy();
      PoeStrategy = class extends BaseStrategy {
        constructor() {
          super("Poe");
        }
        // ========== Required Implementations ==========
        async waitForDOM() {
          return new Promise((resolve) => {
            const check = () => {
              const textarea = document.querySelector('textarea[class*="ChatMessageInputContainer"], textarea[class*="GrowingTextArea"], textarea[placeholder]');
              const footer = document.querySelector('[class*="ChatMessageInputFooter"], [class*="InputFooter"]');
              const actionButtons = document.querySelectorAll('button[aria-label*="Attach"], button[aria-label*="Mention"], button[aria-label*="attachment"]');
              if (textarea && (footer || actionButtons.length > 0)) {
                console.log("Thoughtful Voice: Poe DOM ready (found textarea and footer/buttons)");
                resolve();
              } else if (document.readyState === "complete") {
                setTimeout(() => {
                  const retryTextarea = document.querySelector("textarea");
                  if (retryTextarea) {
                    console.log("Thoughtful Voice: Poe DOM ready (fallback - found basic textarea)");
                    resolve();
                  } else {
                    setTimeout(check, 500);
                  }
                }, 1e3);
              } else {
                setTimeout(check, 500);
              }
            };
            check();
          });
        }
        getInjectionTarget() {
          console.log("Thoughtful Voice: Looking for Poe injection target...");
          const leftButtonsContainer = document.querySelector('[class*="leftButtons"], [class*="LeftButtons"]');
          if (leftButtonsContainer && !this._isTemporaryPopup(leftButtonsContainer)) {
            console.log("Thoughtful Voice: Found Poe leftButtons container directly");
            let wrapper = leftButtonsContainer.querySelector("#thoughtful-voice-poe-wrapper");
            if (!wrapper) {
              wrapper = document.createElement("div");
              wrapper.id = "thoughtful-voice-poe-wrapper";
              wrapper.className = "thoughtful-voice-poe-container";
              wrapper.style.cssText = "display: contents;";
              leftButtonsContainer.appendChild(wrapper);
            }
            return {
              container: wrapper,
              insertBefore: null
            };
          }
          const mentionBtn = document.querySelector('button[aria-label*="Mention"], button[aria-label*="mention"]');
          const attachBtn = document.querySelector('button[aria-label*="Attach"], button[aria-label*="attach"], button[aria-label*="attachment"]');
          const referenceBtn = [mentionBtn, attachBtn].find((b) => b && !this._isTemporaryPopup(b));
          if (referenceBtn) {
            console.log("Thoughtful Voice: Found reference button, injecting in same container");
            const btnContainer = referenceBtn.parentElement;
            if (btnContainer && !this._isTemporaryPopup(btnContainer)) {
              const style = window.getComputedStyle(btnContainer);
              const isFlexContainer = style.display === "flex" || style.display === "inline-flex";
              if (isFlexContainer) {
                console.log("Thoughtful Voice: Parent is flex container, injecting inside");
                let wrapper = btnContainer.querySelector("#thoughtful-voice-poe-wrapper");
                if (!wrapper) {
                  wrapper = document.createElement("div");
                  wrapper.id = "thoughtful-voice-poe-wrapper";
                  wrapper.className = "thoughtful-voice-poe-container";
                  wrapper.style.cssText = "display: contents;";
                  btnContainer.appendChild(wrapper);
                }
                return {
                  container: wrapper,
                  insertBefore: null
                };
              } else {
                const grandParent = btnContainer.parentElement;
                if (grandParent && !this._isTemporaryPopup(grandParent)) {
                  const gpStyle = window.getComputedStyle(grandParent);
                  if (gpStyle.display === "flex" || gpStyle.display === "inline-flex") {
                    let wrapper = grandParent.querySelector("#thoughtful-voice-poe-wrapper");
                    if (!wrapper) {
                      wrapper = document.createElement("div");
                      wrapper.id = "thoughtful-voice-poe-wrapper";
                      wrapper.className = "thoughtful-voice-poe-container";
                      wrapper.style.cssText = "display: contents;";
                      grandParent.appendChild(wrapper);
                    }
                    return {
                      container: wrapper,
                      insertBefore: null
                    };
                  }
                }
              }
            }
          }
          const footer = document.querySelector('[class*="ChatMessageInputFooter"], [class*="InputFooter"], [class*="footer"]');
          if (footer && !this._isTemporaryPopup(footer)) {
            console.log("Thoughtful Voice: Found Poe footer, looking for button group");
            const leftButtonGroup = this._findLeftButtonGroup(footer);
            if (leftButtonGroup && !this._isTemporaryPopup(leftButtonGroup)) {
              let wrapper = leftButtonGroup.querySelector("#thoughtful-voice-poe-wrapper");
              if (!wrapper) {
                wrapper = document.createElement("div");
                wrapper.id = "thoughtful-voice-poe-wrapper";
                wrapper.className = "thoughtful-voice-poe-container";
                wrapper.style.cssText = "display: contents;";
                leftButtonGroup.appendChild(wrapper);
              }
              return {
                container: wrapper,
                insertBefore: null
              };
            }
          }
          const textarea = this.getInputElement();
          if (textarea && !this._isTemporaryPopup(textarea)) {
            const inputContainer = textarea.closest('[class*="ChatMessageInput"], [class*="InputContainer"], form');
            if (inputContainer && !this._isTemporaryPopup(inputContainer)) {
              console.log("Thoughtful Voice: Using input container fallback for Poe");
              const flexContainers = inputContainer.querySelectorAll("div");
              for (const container of flexContainers) {
                const style = window.getComputedStyle(container);
                if ((style.display === "flex" || style.display === "inline-flex") && container.querySelectorAll("button").length >= 2) {
                  let wrapper = container.querySelector("#thoughtful-voice-poe-wrapper");
                  if (!wrapper) {
                    wrapper = document.createElement("div");
                    wrapper.id = "thoughtful-voice-poe-wrapper";
                    wrapper.className = "thoughtful-voice-poe-container";
                    wrapper.style.cssText = "display: contents;";
                    container.appendChild(wrapper);
                  }
                  return {
                    container: wrapper,
                    insertBefore: null
                  };
                }
              }
            }
          }
          console.warn("Thoughtful Voice: No injection target found for Poe");
          return null;
        }
        /**
         * Find the left button group by looking for containers with multiple buttons
         */
        _findLeftButtonGroup(footer) {
          const divs = footer.querySelectorAll("div");
          for (const div of divs) {
            const buttons = div.querySelectorAll("button");
            if (buttons.length >= 2 && buttons.length <= 5) {
              const style = window.getComputedStyle(div);
              if (style.display === "flex" || style.display === "inline-flex") {
                return div;
              }
            }
          }
          return null;
        }
        getInputElement() {
          return document.querySelector('textarea[class*="ChatMessageInputContainer"]') || document.querySelector('textarea[class*="GrowingTextArea"]') || document.querySelector('textarea[placeholder*="Message"]') || document.querySelector('textarea[placeholder*="chat"]') || document.querySelector('[class*="ChatMessageInput"] textarea') || document.querySelector("textarea");
        }
        // ========== Optional Overrides ==========
        getUploadStrategies() {
          return ["paste", "dragAndDrop", "fileInput"];
        }
        getDropZone() {
          const textarea = this.getInputElement();
          if (textarea) {
            return textarea.closest('[class*="ChatMessageInput"], [class*="InputContainer"], form') || textarea;
          }
          return document.body;
        }
        getFileInputElement() {
          return document.querySelector('input[type="file"][accept*="image"]') || document.querySelector('input[type="file"]');
        }
      };
    }
  });

  // src/content/strategies/vertex-ai-search.js
  var VertexAISearchStrategy;
  var init_vertex_ai_search = __esm({
    "src/content/strategies/vertex-ai-search.js"() {
      init_base_strategy();
      VertexAISearchStrategy = class extends BaseStrategy {
        constructor() {
          super("Vertex AI Search");
        }
        // ========== Helper Methods ==========
        /**
         * Recursively query elements across Light DOM and open Shadow DOMs
         * @param {string} selector
         * @param {ParentNode} root
         * @returns {HTMLElement[]}
         */
        _queryAllDeep(selector, root = document) {
          const results = [];
          const visited = /* @__PURE__ */ new Set();
          const traverse = (node) => {
            if (!node || visited.has(node)) return;
            visited.add(node);
            if (typeof node.querySelectorAll === "function") {
              try {
                const matches = node.querySelectorAll(selector);
                for (const el of matches) {
                  results.push(el);
                }
              } catch {
              }
              const allElements = node.querySelectorAll("*");
              for (const el of allElements) {
                if (el.shadowRoot) {
                  traverse(el.shadowRoot);
                }
              }
            }
          };
          traverse(root);
          return results;
        }
        /**
         * Check if an element is visible in the viewport / layout
         * @param {HTMLElement} el
         * @returns {boolean}
         */
        _isVisible(el) {
          if (!el || !(el instanceof Element)) return false;
          const style = window.getComputedStyle(el);
          if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
            return false;
          }
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        }
        /**
         * Check if an element is inside navigation/sidebar or a temporary popup
         * @param {HTMLElement} element
         * @returns {boolean}
         */
        _isExcludedElement(element) {
          if (!element || !(element instanceof Element)) return true;
          if (this._isTemporaryPopup(element)) return true;
          const excludedSelector = [
            "nav",
            "aside",
            '[role="navigation"]',
            "header"
          ].join(", ");
          const excludedAncestor = element.closest(excludedSelector);
          return Boolean(
            excludedAncestor && excludedAncestor !== document.body && excludedAncestor !== document.documentElement
          );
        }
        /**
         * Find first valid matching element (Light DOM first, then Shadow DOM)
         * @param {string[]} selectors
         * @param {boolean} requireVisible
         * @returns {HTMLElement|null}
         */
        _findFirstDeep(selectors, requireVisible = true) {
          for (const selector of selectors) {
            const matches = this._queryAllDeep(selector, document);
            for (const el of matches) {
              if (this._isExcludedElement(el)) continue;
              if (!requireVisible || this._isVisible(el)) {
                return el;
              }
            }
          }
          return null;
        }
        // ========== Required Implementations ==========
        async waitForDOM() {
          return new Promise((resolve) => {
            const startTime = Date.now();
            const maxWait = 15e3;
            const check = () => {
              if (this.getInputElement() || this.getInjectionTarget()) {
                console.log("Thoughtful Voice: Vertex AI Search DOM elements ready");
                resolve();
                return;
              }
              if (Date.now() - startTime > maxWait) {
                console.log("Thoughtful Voice: Vertex AI Search wait timeout, proceeding with fallback");
                resolve();
                return;
              }
              setTimeout(check, 500);
            };
            check();
          });
        }
        _hasGantryShell() {
          return Boolean(document.getElementById("gantry-shell-host"));
        }
        async _gantryBridgeUpload(file) {
          if (!this._hasGantryShell()) return false;
          return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
              const requestId = `tv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
              let settled = false;
              const timer = setTimeout(() => {
                if (settled) return;
                settled = true;
                window.removeEventListener("message", onAck);
                resolve(false);
              }, 8e3);
              const onAck = (ev) => {
                if (ev.source !== window || ev.data?.type !== "TV_ATTACH_FILE_ACK" || ev.data.requestId !== requestId) return;
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                window.removeEventListener("message", onAck);
                resolve(Boolean(ev.data.ok));
              };
              window.addEventListener("message", onAck);
              window.postMessage({
                type: "TV_ATTACH_FILE",
                requestId,
                fileName: file.name,
                fileType: file.type,
                lastModified: file.lastModified,
                fileData: reader.result
              }, "*");
            };
            reader.onerror = () => resolve(false);
            reader.readAsDataURL(file);
          });
        }
        async _tryUploadStrategy(strategyName, file) {
          if (strategyName === "gantryBridge") {
            return await this._gantryBridgeUpload(file);
          }
          return await super._tryUploadStrategy(strategyName, file);
        }
        getInjectionTarget() {
          if (this._hasGantryShell()) {
            return null;
          }
          const lightInput = document.querySelector(
            '.ProseMirror[contenteditable="true"], [role="textbox"][contenteditable="true"], textarea[placeholder], textarea'
          );
          if (lightInput && !this._isExcludedElement(lightInput)) {
            const container = this._findParent(lightInput, (el) => {
              if (this._isExcludedElement(el)) return false;
              if (el === document.body || el === document.documentElement) return false;
              return el.querySelectorAll("button").length >= 1;
            }, 8);
            if (container) {
              const sendBtn = container.querySelector(
                'button[aria-label*="Send" i], button[aria-label*="Submit" i], button[aria-label*="\u50B3\u9001"], button[aria-label*="\u53D1\u9001"], button[type="submit"]'
              );
              if (sendBtn?.parentElement && !this._isExcludedElement(sendBtn.parentElement)) {
                return {
                  container: sendBtn.parentElement,
                  insertBefore: sendBtn
                };
              }
              return {
                container,
                insertBefore: null
              };
            }
          }
          return null;
        }
        getInputElement() {
          return this._findFirstDeep([
            '.ProseMirror[contenteditable="true"]',
            '[role="textbox"][contenteditable="true"]',
            'div[contenteditable="true"]',
            "textarea[aria-label]",
            "textarea",
            '[role="textbox"]'
          ], true);
        }
        // ========== Optional Overrides ==========
        getFileInputElement() {
          const inputs = this._queryAllDeep('input[type="file"]', document);
          return inputs.length > 0 ? inputs[0] : null;
        }
        getUploadStrategies() {
          return ["gantryBridge", "paste", "fileInput", "dragAndDrop"];
        }
        getDropZone() {
          return this.getInputElement() || document.body;
        }
      };
    }
  });

  // src/content/strategies/index.js
  function getStrategyForHost(hostname) {
    for (const { pattern, Strategy, name } of STRATEGIES) {
      if (pattern.test(hostname)) {
        console.log(`Thoughtful Voice: Matched ${name} strategy for ${hostname}`);
        return new Strategy();
      }
    }
    console.log(`Thoughtful Voice: No strategy found for ${hostname}`);
    return null;
  }
  var STRATEGIES;
  var init_strategies = __esm({
    "src/content/strategies/index.js"() {
      init_gemini();
      init_chatgpt();
      init_ai_studio();
      init_perplexity();
      init_poe();
      init_vertex_ai_search();
      STRATEGIES = [
        {
          pattern: /gemini\.google\.com/,
          Strategy: GeminiStrategy,
          name: "Gemini"
        },
        {
          pattern: /chatgpt\.com|chat\.openai\.com/,
          Strategy: ChatGPTStrategy,
          name: "ChatGPT"
        },
        {
          pattern: /aistudio\.google\.com/,
          Strategy: AIStudioStrategy,
          name: "AI Studio"
        },
        {
          pattern: /perplexity\.ai/,
          Strategy: PerplexityStrategy,
          name: "Perplexity"
        },
        {
          pattern: /poe\.com/,
          Strategy: PoeStrategy,
          name: "Poe"
        },
        {
          pattern: /vertexaisearch\.cloud\.google\.com/,
          Strategy: VertexAISearchStrategy,
          name: "Vertex AI Search"
        }
        // ========== Add new platforms below ==========
        // Example:
        // {
        //     pattern: /claude\.ai/,
        //     Strategy: ClaudeStrategy,
        //     name: 'Claude'
        // },
        // {
        //     pattern: /poe\.com/,
        //     Strategy: PoeStrategy,
        //     name: 'Poe'
        // },
        // {
        //     pattern: /grok\.x\.ai|x\.com/,
        //     Strategy: GrokStrategy,
        //     name: 'Grok'
        // },
      ];
    }
  });

  // src/content/upload-notification.js
  var UploadNotification;
  var init_upload_notification = __esm({
    "src/content/upload-notification.js"() {
      UploadNotification = class {
        constructor() {
          this.notification = null;
          this.hideTimeout = null;
        }
        /**
         * Show upload notification
         */
        show(status = "uploading") {
          this.hide(true);
          this.notification = document.createElement("div");
          this.notification.id = "thoughtful-upload-notification";
          this.notification.className = status;
          this.notification.innerHTML = status === "uploading" ? this._createUploadingContent() : this._createCompleteContent();
          document.body.appendChild(this.notification);
          this.notification.onclick = () => this.hide();
          void this.notification.offsetHeight;
          this.notification.classList.add("visible");
          if (status === "complete") {
            this.hideTimeout = setTimeout(() => this.hide(), 3e3);
          }
        }
        /**
         * Transition to complete
         */
        showComplete() {
          if (this.hideTimeout) {
            clearTimeout(this.hideTimeout);
            this.hideTimeout = null;
          }
          if (this.notification) {
            this.notification.classList.remove("uploading");
            this.notification.classList.add("complete", "pulse");
            this.notification.innerHTML = this._createCompleteContent();
            setTimeout(() => {
              if (this.notification) {
                this.notification.classList.remove("pulse");
              }
            }, 200);
            this.hideTimeout = setTimeout(() => this.hide(), 3e3);
          } else {
            this.show("complete");
          }
        }
        /**
         * Hide notification
         */
        hide(immediate = false) {
          if (this.hideTimeout) {
            clearTimeout(this.hideTimeout);
            this.hideTimeout = null;
          }
          if (this.notification) {
            if (immediate) {
              this.notification.remove();
              this.notification = null;
            } else {
              this.notification.classList.remove("visible");
              this.notification.classList.add("hiding");
              setTimeout(() => {
                if (this.notification) {
                  this.notification.remove();
                  this.notification = null;
                }
              }, 250);
            }
          }
        }
        _createUploadingContent() {
          return `
            <div class="notif-header">
                <div class="notif-led"></div>
                <span class="notif-label">SYS STATUS</span>
            </div>
            <div class="notif-content">
                <div class="notif-icon-wrap">
                    <div class="notif-spinner"></div>
                </div>
                <div class="notif-text">
                    <span class="notif-title">Uploading</span>
                    <span class="notif-desc">Processing file...</span>
                </div>
            </div>
        `;
        }
        _createCompleteContent() {
          return `
            <div class="notif-header">
                <div class="notif-led"></div>
                <span class="notif-label">SYS STATUS</span>
            </div>
            <div class="notif-content">
                <div class="notif-icon-wrap">
                    <div class="notif-check">
                        <svg viewBox="0 0 24 24">
                            <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
                        </svg>
                    </div>
                </div>
                <div class="notif-text">
                    <span class="notif-title">Complete</span>
                    <span class="notif-desc">File sent to chat</span>
                </div>
            </div>
        `;
        }
      };
    }
  });

  // src/content/main.js
  var require_main = __commonJS({
    "src/content/main.js"() {
      init_recorder();
      init_screen_recorder();
      init_injector();
      init_bubble();
      init_storage();
      init_strategies();
      init_config();
      init_upload_notification();
      console.log("Thoughtful Voice: Content script loaded");
      async function init() {
        const host = window.location.hostname;
        const strategy = getStrategyForHost(host);
        if (!strategy) {
          console.log("Thoughtful Voice: Unknown platform, extension inactive");
          return;
        }
        console.log(`Thoughtful Voice: Using ${strategy.name} strategy`);
        await strategy.waitForDOM();
        const bubbleRenderer = new BubbleRenderer();
        bubbleRenderer.init();
        const uploadNotification = new UploadNotification();
        const recorder = new Recorder();
        const screenRecorder = new ScreenRecorder(strategy.name.toLowerCase());
        let urlUpdateWatcher = null;
        const startUrlWatcher = (timestamp) => {
          const initialUrl = window.location.href;
          if (urlUpdateWatcher) {
            clearInterval(urlUpdateWatcher);
          }
          let watchDuration = 0;
          const maxWatchTime = 3e4;
          urlUpdateWatcher = setInterval(async () => {
            watchDuration += 500;
            const currentUrl = window.location.href;
            if (currentUrl !== initialUrl) {
              console.log(`Thoughtful Voice: URL changed to ${currentUrl}`);
              await StorageHelper.updateRecordingUrl(timestamp, currentUrl);
              clearInterval(urlUpdateWatcher);
              urlUpdateWatcher = null;
            }
            if (watchDuration >= maxWatchTime) {
              clearInterval(urlUpdateWatcher);
              urlUpdateWatcher = null;
            }
          }, 500);
        };
        let injector = null;
        const handleAudioUpload = async (blob, duration, format = "wav", mimeType = "audio/wav") => {
          const recordingUrl = injector.audioRecordingStartUrl || window.location.href;
          uploadNotification.show("uploading");
          await strategy.handleUpload(blob, duration, format, mimeType);
          uploadNotification.showComplete();
          const seconds = Math.floor(duration / 1e3);
          const m = Math.floor(seconds / 60).toString().padStart(2, "0");
          const s = (seconds % 60).toString().padStart(2, "0");
          const timestamp = Date.now();
          await StorageHelper.saveRecording({
            type: "audio",
            timestamp,
            site: strategy.name,
            url: recordingUrl,
            durationString: `${m}:${s}`,
            durationMs: duration,
            format,
            mimeType: mimeType || blob.type || "audio/wav",
            filename: generateAudioFilename(strategy.name, format)
          }, blob);
          startUrlWatcher(timestamp);
          injector.audioRecordingStartUrl = null;
        };
        const handleVideoUpload = async (result) => {
          const recordingUrl = injector.videoRecordingStartUrl || window.location.href;
          uploadNotification.show("uploading");
          await strategy.handleVideoUpload(result);
          uploadNotification.showComplete();
          const seconds = Math.floor(result.duration / 1e3);
          const m = Math.floor(seconds / 60).toString().padStart(2, "0");
          const s = (seconds % 60).toString().padStart(2, "0");
          const videoFormat = result.format || "mp4";
          const videoMimeType = result.mimeType || (videoFormat === "mp4" ? "video/mp4" : "video/webm");
          const timestamp = Date.now();
          await StorageHelper.saveRecording({
            type: "video",
            timestamp,
            site: strategy.name,
            url: recordingUrl,
            durationString: `${m}:${s}`,
            durationMs: result.duration,
            filename: generateVideoFilename(videoFormat, strategy.name),
            format: videoFormat,
            mimeType: videoMimeType,
            thumbnail: result.thumbnail
            // Add the captured thumbnail
          }, result.blob);
          console.log(`Screen recording uploaded: ${m}:${s} (${result.format.toUpperCase()})`);
          startUrlWatcher(timestamp);
          injector.videoRecordingStartUrl = null;
        };
        injector = new Injector(recorder, screenRecorder, handleAudioUpload, handleVideoUpload);
        const target = strategy.getInjectionTarget();
        injector.inject(target);
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
          if (request.action === "ping") {
            sendResponse({ ok: true, site: strategy.name });
            return false;
          }
          if (request.action === "insertFile") {
            (async () => {
              try {
                const { fileData, fileType, filename } = request;
                console.log(`Thoughtful Voice: Inserting file ${filename} (${fileType})`);
                uploadNotification.show("uploading");
                const dataResp = await fetch(fileData);
                const rawBlob = await dataResp.blob();
                const resolvedType = fileType || rawBlob.type || "application/octet-stream";
                const blob = rawBlob.type === resolvedType ? rawBlob : new Blob([rawBlob], { type: resolvedType });
                const file = new File([blob], filename, { type: resolvedType });
                const success = await strategy._executeUploadStrategies(file);
                if (success) {
                  await strategy.insertText();
                  uploadNotification.showComplete();
                  console.log("Thoughtful Voice: File inserted successfully");
                  sendResponse({ success: true });
                } else {
                  uploadNotification.hide();
                  console.error("Thoughtful Voice: Upload failed");
                  sendResponse({ success: false, error: "Upload failed" });
                }
              } catch (error) {
                uploadNotification.hide();
                console.error("Thoughtful Voice: Insert error:", error);
                sendResponse({ success: false, error: error.message });
              }
            })();
            return true;
          }
        });
        const removeInjectedElements = () => {
          const ids = [
            "thoughtful-voice-btn",
            "ai-screen-recorder-btn",
            "ai-pause-btn",
            "aesthetic-audio-module",
            "aesthetic-screen-module"
          ];
          ids.forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.remove();
          });
        };
        const observer = new MutationObserver(() => {
          const newTarget = strategy.getInjectionTarget();
          const existingButton = document.getElementById("thoughtful-voice-btn");
          if (!existingButton && newTarget) {
            injector.inject(newTarget);
          } else if (existingButton && newTarget) {
            const expectedParent = newTarget.container;
            const currentParent = existingButton.parentElement;
            if (currentParent !== expectedParent) {
              console.log("Thoughtful Voice: Button in wrong location, re-positioning...");
              removeInjectedElements();
              injector.inject(newTarget);
            }
          }
        });
        observer.observe(document.body, { childList: true, subtree: true });
      }
      init();
    }
  });
  require_main();
})();
