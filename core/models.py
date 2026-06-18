import hashlib
from django.db import models
from django.utils import timezone

class DeviceStats(models.Model):
    mac = models.CharField(max_length=17, unique=True)
    ip = models.CharField(max_length=45, default='Unknown')
    nickname = models.CharField(max_length=100, default='')
    credits = models.IntegerField(default=0)
    last_task = models.CharField(max_length=255, default='None')
    last_duration = models.CharField(max_length=50, default='-')
    last_credit = models.IntegerField(default=0)
    status = models.CharField(max_length=50, default='Disconnected')

    def __str__(self):
        return f"{self.nickname or self.mac} ({self.credits} credits)"


class RewardBlock(models.Model):
    server = models.CharField(max_length=100, default="AdminServer")
    device_mac = models.CharField(max_length=17)
    reward = models.IntegerField()
    timestamp = models.DateTimeField(default=timezone.now)
    previous_hash = models.CharField(max_length=64, default="0")
    current_hash = models.CharField(max_length=64)

    def generate_hash(self):
        ts_str = self.timestamp.isoformat() if self.timestamp else ""
        data = (
            self.server +
            self.device_mac +
            str(self.reward) +
            ts_str +
            self.previous_hash
        )
        return hashlib.sha256(data.encode('utf-8')).hexdigest()

    def save(self, *args, **kwargs):
        if not self.previous_hash or self.previous_hash == "0":
            last_block = RewardBlock.objects.order_by('-id').first()
            if last_block:
                self.previous_hash = last_block.current_hash
            else:
                self.previous_hash = "0"
        self.current_hash = self.generate_hash()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"Block #{self.id} - {self.device_mac} (+{self.reward})"

