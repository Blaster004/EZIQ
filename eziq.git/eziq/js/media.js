/* EZIQ — Media: client-side compression (images → WebP, videos → 480p WebM) + upload to Supabase Storage. */
(function () {
  const M = EZ.media = {};
  const bucket = 'media';
  const canWebp = (() => { try { return document.createElement('canvas').toDataURL('image/webp').startsWith('data:image/webp'); } catch (e) { return false; } })();
  const loadImg = (file) => new Promise((res, rej) => { const url = URL.createObjectURL(file); const im = new Image(); im.onload = () => { URL.revokeObjectURL(url); res(im); }; im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Could not read that image.')); }; im.src = url; });
  const toBlob = (cv, type, q) => new Promise(r => cv.toBlob(r, type, q));

  /* image → resized WebP/JPEG blob */
  M.compressImage = async (file, max, q) => {
    max = max || 1280; q = q || .72; if (!/^image\//.test(file.type)) throw new Error('Please choose an image file.');
    const im = await loadImg(file); const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)); const w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(im, 0, 0, w, h);
    const type = canWebp ? 'image/webp' : 'image/jpeg'; let b = await toBlob(cv, type, q); if (b.size > file.size && file.size < 400000 && /jpe?g|webp/.test(file.type)) b = file; return b;
  };
  /* square avatar crop */
  M.avatarBlob = async (file) => { const im = await loadImg(file); const s = Math.min(im.naturalWidth, im.naturalHeight), sx = (im.naturalWidth - s) / 2, sy = (im.naturalHeight - s) / 2; const cv = document.createElement('canvas'); cv.width = cv.height = 320; cv.getContext('2d').drawImage(im, sx, sy, s, s, 0, 0, 320, 320); return toBlob(cv, canWebp ? 'image/webp' : 'image/jpeg', .8); };

  /* video → ≤480p WebM (real-time re-encode; max 60 s) */
  M.compressVideo = (file, onProg) => new Promise((resolve, reject) => {
    if (!/^video\//.test(file.type)) return reject(new Error('Please choose a video file.'));
    if (file.size > 300 * 1024 * 1024) return reject(new Error('That video is too large (max 300 MB).'));
    const canRec = typeof MediaRecorder !== 'undefined' && HTMLCanvasElement.prototype.captureStream;
    const v = document.createElement('video'); v.muted = false; v.playsInline = true; v.preload = 'auto'; const url = URL.createObjectURL(file); v.src = url;
    v.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that video.')); };
    v.onloadedmetadata = () => {
      if (v.duration > 61) { URL.revokeObjectURL(url); return reject(new Error('Videos can be up to 60 seconds.')); }
      if (!canRec) { URL.revokeObjectURL(url); return file.size <= 8 * 1024 * 1024 && /webm|mp4/.test(file.type) ? resolve(file) : reject(new Error('This browser cannot compress video. Use a clip under 8 MB.')); }
      const k = Math.min(1, 480 / Math.min(v.videoWidth, v.videoHeight)); const w = Math.round(v.videoWidth * k / 2) * 2, h = Math.round(v.videoHeight * k / 2) * 2;
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d'); const vs = cv.captureStream(24);
      let as = null; try { const cs = (v.captureStream || v.mozCaptureStream).call(v); as = cs.getAudioTracks()[0]; } catch (e) { } if (as) vs.addTrack(as);
      const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)); if (!mime) { URL.revokeObjectURL(url); return reject(new Error('This browser cannot compress video.')); }
      const rec = new MediaRecorder(vs, { mimeType: mime, videoBitsPerSecond: 650000, audioBitsPerSecond: 64000 }); const chunks = []; rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      let raf; const draw = () => { cx.drawImage(v, 0, 0, w, h); if (onProg && v.duration) onProg(Math.min(1, v.currentTime / v.duration)); raf = requestAnimationFrame(draw); };
      rec.onstop = () => { cancelAnimationFrame(raf); URL.revokeObjectURL(url); const b = new Blob(chunks, { type: 'video/webm' }); resolve(b.size < file.size || file.size > 15e6 ? b : file); };
      v.onended = () => { try { rec.stop(); } catch (e) { } };
      rec.start(500); v.play().then(draw).catch(() => { URL.revokeObjectURL(url); reject(new Error('Could not process that video. Tap again after interacting with the page.')); });
    };
  });

  const blobToData = (b) => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
  /* upload → public URL (offline mode: images become small data URLs) */
  M.upload = async (blob, ext) => {
    const u = EZ.me();
    if (!EZ.cloud) { if (/^video/.test(blob.type)) throw new Error('Video upload needs the online (Supabase) version.'); return blobToData(blob); }
    const path = u.id + '/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) + '.' + (ext || (blob.type.includes('webm') ? 'webm' : blob.type.includes('mp4') ? 'mp4' : blob.type.includes('webp') ? 'webp' : 'jpg'));
    const { error } = await EZ.sb.storage.from(bucket).upload(path, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false }); if (error) throw new Error('Upload failed: ' + error.message);
    return EZ.sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  };
  M.remove = async (urls) => { if (!EZ.cloud) return; const paths = (urls || []).map(x => (typeof x === 'string' ? x : x.u) || '').filter(x => x.includes('/' + bucket + '/')).map(x => decodeURIComponent(x.split('/' + bucket + '/')[1])); if (paths.length) try { await EZ.sb.storage.from(bucket).remove(paths); } catch (e) { } };
  M.fmt = (n) => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.round(n / 1024) + ' KB';
  EZ.avatarOf = (id) => { const u = EZ.db().users.find(x => x.id === id); return u && u.avatar; };
})();
