from __future__ import annotations

import ipaddress


def mask_ip(value: str | None) -> str:
    """Reduz a precisão do IP para guardar em sessões (minimização de dados, LGPD).

    IPv4 -> /24 (último octeto zerado). IPv6 -> /48.
    """
    if not value:
        return ""
    try:
        addr = ipaddress.ip_address(value)
    except ValueError:
        return ""
    prefix = 24 if addr.version == 4 else 48
    network = ipaddress.ip_network(f"{addr}/{prefix}", strict=False)
    return f"{network.network_address}/{prefix}"
