set -e
cd "$(dirname "$0")"
mkdir -p out3
v=presse
VER=$v node music2.cjs; VER=$v node sfx2.cjs
ffmpeg -loglevel error -y -i music_$v.wav -i sfx_$v.wav -filter_complex "[0]volume=0.75[m];[1]volume=0.7[s];[m][s]amix=inputs=2:normalize=0,loudnorm=I=-15:TP=-1.5:LRA=11" -ar 44100 mix_$v.wav
for f in v s; do
  rm -rf fr3_${v}_$f; VER=$v node render2.cjs $f fr3_${v}_$f
  ffmpeg -loglevel error -y -framerate 30 -i fr3_${v}_$f/%04d.png -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -profile:v high -movflags +faststart silent3_${v}_$f.mp4
done
ffmpeg -loglevel error -y -i silent3_presse_v.mp4 -i mix_presse.wav -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart out3/IP5_pub_presse_9x16.mp4
cp silent3_presse_v.mp4 out3/IP5_pub_presse_9x16_muet.mp4
ffmpeg -loglevel error -y -i silent3_presse_s.mp4 -i mix_presse.wav -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart out3/IP5_pub_presse_1x1.mp4
ffmpeg -loglevel error -y -i sfx_presse.wav -af loudnorm=I=-20:TP=-2 -ar 44100 sfxonly_presse.wav
ffmpeg -loglevel error -y -i silent3_presse_v.mp4 -i sfxonly_presse.wav -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart out3/IP5_pub_presse_9x16_sans_musique.mp4
ffmpeg -loglevel error -y -i silent3_presse_s.mp4 -i sfxonly_presse.wav -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart out3/IP5_pub_presse_1x1_sans_musique.mp4
cp fr3_presse_v/0081.png out3/IP5_pub_presse_couverture_9x16.png
echo FINI
