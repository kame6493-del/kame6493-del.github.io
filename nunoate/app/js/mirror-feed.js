// 前のカメラを開いて video に流すだけ。録画・保存・送信はしない。
let stream = null;

export async function openFrontCamera(video) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('nocam');
  stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } },
    audio: false,
  });
  video.srcObject = stream;
  video.setAttribute('playsinline', '');
  video.muted = true;
  await video.play();
  return stream;
}

export function closeCamera(video) {
  if (stream) stream.getTracks().forEach(t => t.stop());
  stream = null;
  if (video) video.srcObject = null;
}

// アプリが裏に回ったらカメラを止める(「カメラが起動したままで怖い」への答え)
export function stopWhenHidden(video, onStop) {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && stream) { closeCamera(video); onStop?.(); }
  });
}
