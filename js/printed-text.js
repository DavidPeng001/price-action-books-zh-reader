// Normalize PDF extraction artifacts for display without changing source books.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.PrintedText = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const bullet = /^ {0,3}r[ \t]+(\S.*)$/;
  const sentenceEnd = /[.!?。！？：:][”’"'）)\]]*\s*$/;

  function normalize(md) {
    // Title cleanup can leave a page marker directly against the next word.
    // Keep markers as separate blocks so the bilingual page matcher sees them.
    const lines = md.replace(/\s*(<!--\s*PDF page \d+\s*-->)\s*/gi, "\n\n$1\n\n").split("\n");
    const output = [];
    let inList = false;
    let fence = "";
    const blank = () => { if (output.length && output[output.length - 1] !== "") output.push(""); };

    for (let i = 0; i < lines.length; i++) {
      let line = lines[i];
      const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
      if (fence || fenceMatch) {
        if (inList) { blank(); inList = false; }
        output.push(line);
        if (!fence) fence = fenceMatch[1][0];
        else if (fenceMatch && fenceMatch[1][0] === fence) fence = "";
        continue;
      }

      // PDF drop capitals are often extracted as a separate line (T\nraders).
      if (/^[A-Z]$/.test(line) && i + 1 < lines.length && /^[a-z]/.test(lines[i + 1])) {
        line += lines[++i];
      }
      const match = line.match(bullet);
      if (match) {
        if (!inList) blank();
        output.push("- " + match[1]);
        inList = true;
        continue;
      }
      if (inList) {
        // Wrapped lines belong to the current item until its sentence ends.
        // Page comments, headings and blank lines always end the list.
        const previous = output[output.length - 1];
        const boundary = !line.trim() || /^\s*(?:<!--|#{1,6}\s|```|~~~|!\[|[-*+]\s|\d+\.\s)/.test(line);
        if (!boundary && !sentenceEnd.test(previous)) {
          output[output.length - 1] += " " + line.trim();
          continue;
        }
        blank();
        inList = false;
      }
      output.push(line);
    }
    return output.join("\n");
  }

  return { normalize };
});
