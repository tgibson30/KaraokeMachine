# KaraokeMachine

## TypeScript tooling

The application can be migrated one file at a time. The shared
`tsconfig.base.json` enables strict checking for TypeScript, accepts existing
JavaScript without checking its types, and generates no output files.

Use Node 22.13 or newer within Node 22, or Node 24+. `.nvmrc` selects Node 22
when using nvm. Install dependencies for all four JavaScript projects from the
repository root:

```sh
npm run tooling:install
```

Check all four projects, or one project at a time:

```sh
npm run typecheck
npm run typecheck:mobile
npm run typecheck:server
npm run typecheck:audio
npm run typecheck:stage
```

Each project also provides `npm run typecheck:watch` from its own directory.
The mobile app's `npm run build` runs its type check before Vite, and
`npm run lint` covers JavaScript, JSX, TypeScript, and TSX. Existing JavaScript
lint findings remain part of the migration backlog; the lint rules are not
disabled to hide them.

TypeScript 5.9.3 and typescript-eslint 8.75.0 are pinned to compatible versions.
The patched linter dependencies require a newer Node version than the previous
local Node 20.17 installation. The audio processor's existing `latest` OpenAI
dependency also currently requires Node 22 or newer. The Node services retain
their existing CommonJS and ES module formats. Their type definitions match
Express 4 for the karaoke server and Express 5 for the audio processor.

The main-stage project describes the state created by `sessionVariables.js`
in `types/globals.d.ts` and loads type definitions for the browser SDKs.
`sessionVariables.js` is excluded from that type-checking project to prevent
duplicate declarations; keep its runtime values and the declarations aligned.
Legacy `*_old.*` files, generated assets, and the vendored QR code script are
outside the main-stage project's initial input list.

This setup does not compile or serve TypeScript for the Node services or main
stage yet. Add their build and deployment steps when converting executable
files. The mobile app already has Vite to handle converted files.

## Audio processing server setup

Karaoke Audio Processing Server Setup Instructions
Harware Reccomendations - 4 CPU, 26GB RAM, 1 GPU

1. Install Docker and Docker Model Runner
    - https://docs.docker.com/engine/install
    - https://docs.docker.com/ai/model-runner/get-started/

2. Install Nvida Driver

--First update the apt repo
--Run this:
    sudo nano /etc/apt/sources.list.d/debian.sources

--And paste this at the bottom of the file
Types: deb
URIs: http://deb.debian.org/debian
Suites: bookworm bookworm-updates
Components: main contrib non-free non-free-firmware
Signed-By: /usr/share/keyrings/debian-archive-keyring.gpg

Types: deb
URIs: http://security.debian.org/debian-security
Suites: bookworm-security
Components: main contrib non-free non-free-firmware
Signed-By: /usr/share/keyrings/debian-archive-keyring.gpg

--Now we can install the driver. Run this:
sudo apt install -y \
  dkms \
  build-essential \
  linux-headers-$(uname -r) \
  linux-headers-cloud-amd64 \
  nvidia-kernel-dkms \
  nvidia-driver \
  firmware-misc-nonfree

--Force a rebuild:
sudo dkms autoinstall
sudo update-initramfs -u
sudo reboot

--Confirm driver is installed:
nvidia-smi

--Next install Docker GPU support:
curl -fsSL https://nvidia.github.io/libnvidia-container/gpgkey | \
sudo gpg --dearmor -o /usr/share/keyrings/nvidia-container-toolkit-keyring.gpg

curl -s -L https://nvidia.github.io/libnvidia-container/stable/deb/nvidia-container-toolkit.list | \
sed 's#deb https://#deb [signed-by=/usr/share/keyrings/nvidia-container-toolkit-keyring.gpg] https://#g' | \
sudo tee /etc/apt/sources.list.d/nvidia-container-toolkit.list

sudo apt update
sudo apt install -y nvidia-container-toolkit

sudo nvidia-ctk runtime configure --runtime=docker
sudo systemctl restart docker

--Test Docker GPU access
docker run --rm --gpus all \
  nvidia/cuda:12.2.2-base-ubuntu22.04 \
  nvidia-smi

--Run this if you are on a machine with 4 CPU
-- -- This is cheap insurance against:
-- -- large model loads
-- -- audio preprocessing spikes
-- -- Hugging Face cache operations

- Even if it never gets used, it's helpful protection for long-running inference services.

sudo fallocate -l 16G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
