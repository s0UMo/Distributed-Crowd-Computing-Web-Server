import os
import sys
import django

# Set up Django environment
sys.path.append(r"d:\Distributed Crowd Computing Web Server")
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "crowd_computing.settings")
django.setup()

from core.models import RewardBlock

last_block = RewardBlock.objects.last()
if last_block:
    print(f"Targeting Block #{last_block.id} (Device: {last_block.device_mac})")

    RewardBlock.objects.filter(id=last_block.id).update(reward=99999)
    print("Tamper successful! Reward modified in database.")
else:
    print("No blocks found. Complete a task first to generate a block.")
