from django.db import models

class DeviceStats(models.Model):
    mac = models.CharField(max_length=17, unique=True)
    ip = models.CharField(max_length=45, default='Unknown')
    credits = models.IntegerField(default=0)
    last_task = models.CharField(max_length=255, default='None')
    last_duration = models.CharField(max_length=50, default='-')
    last_credit = models.IntegerField(default=0)
    status = models.CharField(max_length=50, default='Disconnected')

    def __str__(self):
        return f"{self.mac} ({self.credits} credits)"

