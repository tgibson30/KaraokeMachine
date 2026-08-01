# KaraokeMachine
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