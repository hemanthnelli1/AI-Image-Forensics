const contexts = {
  photo: [
    "Photograph",
    "The photo model may apply. A high score can still be wrong, especially on re-saved or unusual photos.",
  ],
  screen: [
    "Screenshot",
    "The model cannot verify a conversation or the events shown on a screen. Check the original app or message export.",
  ],
  drawing: [
    "Digital illustration",
    "The photo model cannot reliably distinguish hand-drawn art from generated art. Look for the artist’s original file.",
  ],
  cartoon: [
    "Anime or cartoon",
    "Outlines and flat colour can be deliberate. The photo model cannot determine how this artwork was made.",
  ],
  graphic: [
    "Computer graphic",
    "Sharp shapes can come from ordinary design software. The photo model cannot confirm AI generation.",
  ],
  meme: [
    "Captioned image or meme",
    "Check the caption and underlying image separately. The model cannot tell whether they belong together.",
  ],
  document: [
    "Document",
    "Read the text and verify it with the issuer. The photo model cannot authenticate a document or signature.",
  ],
  unknown: [
    "Uncertain",
    "There is no clear match to a supported image type. Treat the photo model’s result with caution.",
  ],
};

export function contextFor(pixels, exif = {}, ocr) {
  const { stats: s, width, height } = pixels;
  const answer = (key, reason) => ({
    key,
    title: contexts[key][0],
    advice: contexts[key][1],
    reason,
  });
  if (!s || s.total < 1024 || s.bins < 2)
    return answer(
      "unknown",
      "There is too little visual information to assess the image type.",
    );
  const { flat, axis, white, black, lines, vivid, bins } = s;
  const screen = /screenshot|screen capture|snipping tool/i.test(
    exif.Software || "",
  );
  const visualText = lines >= 5 || ocr?.lines >= 4;
  if (screen || ocr?.ui)
    return answer(
      "screen",
      screen
        ? "The software tag mentions a screen capture."
        : "Recognised text includes several interface controls.",
    );
  if (white > 0.66 && visualText && vivid < 0.09 && height > width * 1.12)
    return answer(
      "document",
      "A tall, light page has several bands of text-like detail.",
    );
  if (ocr?.caption && white < 0.6 && flat < 0.65)
    return answer(
      "meme",
      "Large text sits along the edge of a detailed image. A poster can look similar.",
    );
  if (
    flat > 0.49 &&
    visualText &&
    (axis > 0.38 ||
      ocr?.lines > 6 ||
      (flat > 0.8 && Math.abs(width / height - 16 / 9) < 0.03)) &&
    !exif.Model
  )
    return answer(
      "screen",
      "Large areas of solid colour surround repeated rows of detail. A digital document can look similar.",
    );
  if (exif.Make && exif.Model && flat < 0.65)
    return answer(
      "photo",
      "The file contains camera make and model tags. These can be changed.",
    );
  if (flat > 0.67 && axis > 0.64 && bins > 3)
    return answer(
      "graphic",
      "Most areas have uniform colours and many edges run horizontally or vertically.",
    );
  if (
    flat > 0.52 &&
    vivid > 0.15 &&
    black > 0.025 &&
    black < 0.42 &&
    axis < 0.48
  )
    return answer(
      "cartoon",
      "Distinct dark contours and large areas of saturated colour suggest stylised artwork.",
    );
  if (flat > 0.5 && vivid > 0.18 && bins > 10 && axis < 0.58)
    return answer(
      "drawing",
      "Broad areas of colour meet along curved or diagonal edges.",
    );
  if (flat < 0.34 && bins > 160 && axis < 0.38 && white < 0.4)
    return answer(
      "photo",
      "Many colour shades and irregular fine details resemble a photograph. A rendering can share these traits.",
    );
  return answer(
    "unknown",
    "The colour, detail and layout cues overlap several image types.",
  );
}

export function describe(result, file, pixels, ocr) {
  const m = result.metadata || {},
    c = result.compression || {},
    exif = m.exif || {};
  const context = contextFor(pixels, exif, ocr);
  const format =
    m.format ||
    pixels.format ||
    file.type?.split("/")[1]?.toUpperCase() ||
    "Unknown";
  const size = pixels.width || m.width;
  const dimensions = size
    ? size + " × " + (pixels.height || m.height) + " px"
    : "Dimensions unavailable";
  const hash = pixels.hash || m.sha256;
  const count = Object.keys(exif).length;
  const tags = m.exif
    ? count
      ? count + " embedded tags"
      : "No EXIF tags found"
    : "EXIF unavailable";
  const confidence =
    result.analysis?.Confidence ??
    (Number.isFinite(result.confidence)
      ? (result.confidence * (result.confidence <= 1 ? 100 : 1)).toFixed(2) +
        "%"
      : "Unavailable");
  const prediction = result.prediction || "Unavailable";
  const ai = result.analysis?.["AI Probability"];
  const detail = pixels.stats?.detail;
  const compression =
    c.jpeg && c.estimated_quality && c.estimated_quality !== "Unknown"
      ? c.estimated_quality + " estimated JPEG quality"
      : c.bits_per_pixel != null
        ? c.bits_per_pixel + " bits per pixel"
        : format + " · quality unavailable";
  const warning =
    c.estimated_quality === "Low"
      ? " Heavy JPEG compression can obscure fine detail."
      : "";
  const fft = !!(result.previews?.[2] || result.fft_image);
  const ela = format === "JPEG" && !!(result.previews?.[1] || result.ela_image);
  const nodes = [
    [
      "AI prediction",
      prediction,
      ai
        ? "The model gave this image an AI score of " +
          ai +
          ". It compares visual patterns it learned from other images."
        : "The model compares visual patterns learned during training.",
      context.advice,
    ],
    [
      "Confidence",
      confidence,
      "This shows how strongly the model favours its answer. A higher number means it leans more strongly towards that label.",
      "Even a confident prediction can be wrong. This score does not tell you whether the scene actually happened.",
    ],
    [
      "Texture",
      detail == null ? "Not measured" : detail.toFixed(2) + " / 255",
      detail == null
        ? "No local detail sample is available."
        : "We compared each pixel with its neighbours. The average brightness difference was " +
          detail.toFixed(2) +
          " on a scale from 0 to 255. Larger differences mean more fine detail.",
      "This measures fine detail. Edges, resizing and camera noise all affect it.",
    ],
    [
      "Frequency",
      fft ? "Pattern view ready" : "Pattern view unavailable",
      "Look near the centre of the plot for broad changes in light. Look towards the edges for fine, repeating details.",
      "A bright peak can come from fabrics, grids or resizing. It does not locate edits.",
    ],
    [
      "Metadata",
      tags,
      exif.Model
        ? "The embedded camera model reads “" + exif.Model + "”."
        : "EXIF stores details such as camera settings. Many apps remove them on export.",
      "Tags can be rewritten. Missing tags say little about the origin.",
    ],
    [
      "Compression",
      compression,
      c.jpeg
        ? "Saving a JPEG removes some detail to reduce file size. The file’s settings help estimate how much detail it kept."
        : "Encoded size depends on format and image complexity. JPEG quality estimates do not apply to every file.",
      "Saving or sharing a file can change these measurements." + warning,
    ],
    [
      "Edit clues",
      ela ? "JPEG comparison available" : "No JPEG comparison",
      ela
        ? "Error Level Analysis shows which areas change on another JPEG save. Inspect bright edges alongside the original."
        : "Look at edge and noise transitions in Pixel Lab. JPEG error analysis needs a suitable JPEG file.",
      "These clues cannot confirm an edit or rule one out. Normal detail can create the same patterns.",
    ],
  ];
  return {
    context,
    nodes,
    exif,
    tags,
    compression,
    format,
    dimensions,
    hash,
    prediction,
    confidence,
    warning,
    fft,
    ela,
  };
}

export function answerFor(question, e) {
  const q = question.toLowerCase();
  const { context, confidence, prediction, nodes, tags, compression, warning } =
    e;
  const verdict =
    "The model returned “" +
    prediction +
    "” with " +
    confidence +
    " confidence. ";
  if (/screenshot|chat|conversation|message/.test(q))
    return (
      "The tentative type is " +
      context.title.toLowerCase() +
      ". Even a genuine screenshot can show altered messages. Verify the conversation in the original app."
    );
  if (/metadata|exif|camera/.test(q))
    return tags + ". " + nodes[4][2] + " " + nodes[4][3];
  if (/confidence|percent|probability|score/.test(q))
    return verdict + nodes[1].slice(2).join(" ");
  if (/origin|source|came from|where|who|author|credential/.test(q))
    return (
      tags +
      ". No verified chain of ownership is available. Compare this file’s SHA-256 with a trusted copy and check the publisher."
    );
  if (/edit|tamper|manipulat|photoshop|\bela\b/.test(q))
    return "Edits remain possible. " + nodes[6].slice(2).join(" ") + warning;
  if (/compress|jpeg|quality/.test(q))
    return compression + ". " + nodes[5].slice(2).join(" ");
  if (/hash|fingerprint|dna/.test(q))
    return e.hash
      ? "SHA-256 starts with " +
          e.hash.slice(0, 12) +
          ". Matching the full hash identifies identical file bytes. It cannot identify the creator."
      : "File hash unavailable.";
  if (/texture|noise|edge/.test(q)) return nodes[2].slice(1).join(" · ");
  if (/fft|spectrum|frequen/.test(q)) return nodes[3].slice(1).join(" · ");
  if (
    /limit|type|applic|context|document|cartoon|anime|meme|illustration/.test(q)
  )
    return context.reason + " " + context.advice + warning;
  if (/useful|evidence|check|trust/.test(q))
    return (
      "For this file, start with its likely context. " +
      context.advice +
      " " +
      (e.ela
        ? "Compare the JPEG error layer with the original."
        : "Inspect edges and noise together.") +
      warning
    );
  if (
    /\b(ai|fake|real|why|verdict|prediction|generated|authentic|classify|classified)\b/.test(
      q,
    )
  )
    return (
      verdict +
      nodes[0][2] +
      " No verified feature attribution explains this individual decision. " +
      context.advice
    );
  return "I can’t establish that from this analysis. Try asking about the verdict, editing, metadata, source or limitations.";
}
