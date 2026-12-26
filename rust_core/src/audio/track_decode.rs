//! Decode WAV/OGG/MP3 files into interleaved stereo f32 PCM with symphonia.

use std::path::Path;
use symphonia::core::audio::SampleBuffer;
use symphonia::core::codecs::DecoderOptions;
use symphonia::core::formats::FormatOptions;
use symphonia::core::io::MediaSourceStream;
use symphonia::core::meta::MetadataOptions;
use symphonia::core::probe::Hint;

/// Decode the whole file into stereo interleaved samples (L, R, L, R, ...).
pub fn decode_stereo(path: &str) -> anyhow::Result<Vec<f32>> {
    let file = std::fs::File::open(path)?;
    let mss = MediaSourceStream::new(Box::new(file), Default::default());
    let mut hint = Hint::new();
    if let Some(ext) = Path::new(path).extension().and_then(|e| e.to_str()) {
        hint.with_extension(ext);
    }
    let probed = symphonia::default::get_probe().format(
        &hint,
        mss,
        &FormatOptions::default(),
        &MetadataOptions::default(),
    )?;
    let mut format = probed.format;
    let (track_id, params) = {
        let t = format
            .default_track()
            .ok_or_else(|| anyhow::anyhow!("No audio track in {path}"))?;
        (t.id, t.codec_params.clone())
    };
    let mut decoder =
        symphonia::default::get_codecs().make(&params, &DecoderOptions::default())?;
    let mut out: Vec<f32> = Vec::new();
    let mut sbuf: Option<SampleBuffer<f32>> = None;
    loop {
        let Ok(packet) = format.next_packet() else {
            break;
        };
        if packet.track_id() != track_id {
            continue;
        }
        let Ok(decoded) = decoder.decode(&packet) else {
            continue;
        };
        let spec = *decoded.spec();
        let ch = spec.channels.count().max(1);
        let capacity = decoded.capacity() as u64;
        let need_new = match &sbuf {
            Some(b) => b.capacity() < capacity as usize,
            None => true,
        };
        if need_new {
            sbuf = Some(SampleBuffer::<f32>::new(capacity, spec));
        }
        let buf = sbuf.as_mut().unwrap();
        buf.copy_interleaved_ref(decoded);
        for frame in buf.samples().chunks(ch) {
            let l = frame[0];
            let r = if ch > 1 { frame[1] } else { l };
            out.push(l);
            out.push(r);
        }
    }
    if out.is_empty() {
        anyhow::bail!("No audio samples decoded from {path}");
    }
    Ok(out)
}
