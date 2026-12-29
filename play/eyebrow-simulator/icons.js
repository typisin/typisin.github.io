const paths = {
  pluck:'<path d="m3 18 2-4L17 3q4-1 4 3L10 20l-4 1M6 16 20 4"/>',
  trim:'<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8 8 20 20M8 16 20 4"/>',
  fill:'<path d="M3 21l1-5L17 3q1-1 2 0l2 2q1 1 0 2L8 20zM14 6l4 4M4 16l4 4"/>',
  guide:'<path d="M2 15Q11 2 22 9Q14 10 2 15Z" stroke-dasharray="2 3"/><path d="M3 19q11-5 18-5"/>',
  undo:'<path d="M9 4 3 10l6 6M3 10h11a6 6 0 0 1 0 12h-3"/>',
  mirror:'<path d="M12 2v20M8 5 2 17h6zM16 5l6 12h-6z"/>',
  clear:'<path d="M3 6h18m-16 0 2 15h10l2-15M9 6V3h6v3m-5 4v7m4-7v7"/>',
  zoom:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6m-3-3v6"/>',
  looks:'<path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z"/>',
  sparkle:'<path fill="currentColor" stroke="none" d="M10 1Q11 11 20 13Q11 14 10 24Q9 14 0 13Q9 11 10 1M19 0Q19 5 24 5Q19 6 19 11Q18 6 14 5Q18 5 19 0"/>',
};
export const icon = name => '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">'+paths[name]+'</svg>';

export function toolCursor(tool) {
  const image='<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round">'+
    '<g stroke="#fff2ce" stroke-width="4">'+paths[tool]+'</g><g stroke="#a51551" stroke-width="2">'+paths[tool]+'</g></svg>';
  return 'url("data:image/svg+xml,'+encodeURIComponent(image)+'") '+(tool==='trim' ? '19 18' : '6 30')+', crosshair';
}
