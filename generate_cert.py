import os
import sys
import socket
from datetime import datetime, timedelta

# Set up environment path to find cryptography library
sys.path.append(r"d:\Distributed Crowd Computing Web Server\venv\Lib\site-packages")

from cryptography import x509
from cryptography.x509.oid import NameOID
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives import serialization

import ipaddress

def main():
    print("[*] Generating 2048-bit RSA Private Key...")
    private_key = rsa.generate_private_key(
        public_exponent=65537,
        key_size=2048,
    )

    # Get local IP
    hostname = socket.gethostname()
    local_ip = socket.gethostbyname(hostname)

    print(f"[*] Detected Local Network IP: {local_ip}")

    # Set up Certificate Attributes
    subject = issuer = x509.Name([
        x509.NameAttribute(NameOID.COUNTRY_NAME, u"US"),
        x509.NameAttribute(NameOID.STATE_OR_PROVINCE_NAME, u"California"),
        x509.NameAttribute(NameOID.LOCALITY_NAME, u"San Francisco"),
        x509.NameAttribute(NameOID.ORGANIZATION_NAME, u"Distributed Crowd Computing"),
        x509.NameAttribute(NameOID.COMMON_NAME, u"localhost"),
    ])

    print("[*] Building Self-Signed Certificate...")
    cert = x509.CertificateBuilder().subject_name(
        subject
    ).issuer_name(
        issuer
    ).public_key(
        private_key.public_key()
    ).serial_number(
        x509.random_serial_number()
    ).not_valid_before(
        datetime.now() - timedelta(days=1)
    ).not_valid_after(
        datetime.now() + timedelta(days=365)
    ).add_extension(
        x509.SubjectAlternativeName([
            x509.DNSName(u"localhost"),
            x509.IPAddress(ipaddress.ip_address("127.0.0.1")),
            x509.IPAddress(ipaddress.ip_address(local_ip)),
        ]),
        critical=False,
    ).sign(private_key, hashes.SHA256())

    print("[*] Saving Private Key to 'key.pem'...")
    with open("key.pem", "wb") as f:
        f.write(private_key.private_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PrivateFormat.TraditionalOpenSSL,
            encryption_algorithm=serialization.NoEncryption(),
        ))

    print("[*] Saving Certificate to 'cert.pem'...")
    with open("cert.pem", "wb") as f:
        f.write(cert.public_bytes(serialization.Encoding.PEM))

    print("[+] SSL Self-Signed Certificates successfully generated!")

if __name__ == "__main__":
    main()
