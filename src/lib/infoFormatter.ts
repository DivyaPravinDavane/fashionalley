export interface StructuredTable {
  headers: string[];
  rows: string[][];
}

export interface StructuredInfoContent {
  paragraphs: string[];
  bullets: string[];
  tables: StructuredTable[];
  supportEmails: string[];
  supportPhones: string[];
}

function stripTagsAndClean(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#039;/gi, "'")
    .replace(/&rsquo;/gi, "’")
    .replace(/&lsquo;/gi, "‘")
    .replace(/&ldquo;/gi, "“")
    .replace(/&rdquo;/gi, "”")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Parses legacy OpenCart HTML from `oc_information_description` into clean,
 * structured text blocks, bullet points, and tables while stripping ALL
 * images, inline styles, duplicate titles, and TinyMCE editor artifacts.
 */
export function parseOpenCartInfoHtml(
  rawHtml: string,
  pageTitle: string
): StructuredInfoContent {
  let html = String(rawHtml || "");

  // Decode one more pass in case DB double-encoded entities
  if (html.includes("&lt;") || html.includes("&gt;")) {
    html = html
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#039;/gi, "'")
      .replace(/&amp;/gi, "&");
  }

  // Remove HTML comments, scripts, styles, images, figures, svgs, and TinyMCE resize bars
  html = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<img[^>]*>/gi, "")
    .replace(/<picture[\s\S]*?<\/picture>/gi, "")
    .replace(/<figure[\s\S]*?<\/figure>/gi, "")
    .replace(/<svg[\s\S]*?<\/svg>/gi, "")
    .replace(/<div[^>]*data-mce-bogus[^>]*>[\s\S]*?<\/div>/gi, "")
    .replace(/<div[^>]*mce-resize-bar[^>]*>[\s\S]*?<\/div>/gi, "");

  // Collect emails & phone numbers mentioned
  const plainAll = stripTagsAndClean(html);
  const emailMatches = plainAll.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
  const supportEmails = Array.from(new Set(emailMatches.map((e) => e.toLowerCase())));
  const phoneMatches = plainAll.match(/\+91[\s-]?\d{5}[\s-]?\d{5}|\+91[\s-]?\d{10}/g) || [];
  const supportPhones = Array.from(new Set(phoneMatches.map((p) => p.trim())));

  // 1. Extract tables cleanly
  const tables: StructuredTable[] = [];
  html = html.replace(/<table[\s\S]*?<\/table>/gi, (tableHtml) => {
    const rowMatches = tableHtml.match(/<tr[\s\S]*?<\/tr>/gi) || [];
    const parsedRows: string[][] = [];
    for (const tr of rowMatches) {
      const cellMatches = tr.match(/<(?:td|th)[^>]*>[\s\S]*?<\/(?:td|th)>/gi) || [];
      const cells = cellMatches.map((c) => stripTagsAndClean(c)).filter((c) => c.length > 0);
      if (cells.length > 0) parsedRows.push(cells);
    }
    if (parsedRows.length >= 2) {
      tables.push({
        headers: parsedRows[0],
        rows: parsedRows.slice(1),
      });
    } else if (parsedRows.length === 1) {
      tables.push({ headers: [], rows: parsedRows });
    }
    return "";
  });

  // 2. Extract list items cleanly
  const bullets: string[] = [];
  html = html.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_m, inner) => {
    const text = stripTagsAndClean(inner);
    if (text && !/^support:\s*$/i.test(text)) {
      bullets.push(text);
    }
    return "";
  });

  // Remove empty list wrappers and duplicate heading tags
  html = html
    .replace(/<\/?(?:ul|ol)[^>]*>/gi, "")
    .replace(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/gi, (_m, inner) => {
      const heading = stripTagsAndClean(inner).toLowerCase();
      const normalizedTitle = pageTitle.toLowerCase().trim();
      if (
        !heading ||
        heading === normalizedTitle ||
        heading === "fashion alley" ||
        normalizedTitle.includes(heading) ||
        heading.includes(normalizedTitle)
      ) {
        return "";
      }
      return `<p>${stripTagsAndClean(inner)}</p>`;
    });

  // 3. Extract paragraphs cleanly
  const paragraphs: string[] = [];
  const pMatches = html.match(/<p[^>]*>[\s\S]*?<\/p>/gi) || [];
  for (const p of pMatches) {
    const text = stripTagsAndClean(p);
    if (text && text.toLowerCase() !== pageTitle.toLowerCase().trim()) {
      paragraphs.push(text);
    }
  }

  // Fallback if content had plain text without <p> or <li>
  if (paragraphs.length === 0 && bullets.length === 0 && tables.length === 0) {
    const leftover = stripTagsAndClean(html);
    if (leftover && leftover.toLowerCase() !== pageTitle.toLowerCase().trim()) {
      paragraphs.push(leftover);
    }
  }

  return {
    paragraphs,
    bullets,
    tables,
    supportEmails,
    supportPhones,
  };
}
