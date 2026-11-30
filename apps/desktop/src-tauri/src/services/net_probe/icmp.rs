//! ICMP echo for the net probe: iphlpapi `IcmpSendEcho`, no admin rights.

#[cfg(windows)]
mod imp {
    use std::net::Ipv4Addr;

    use windows::Win32::Foundation::HANDLE;
    use windows::Win32::NetworkManagement::IpHelper::{
        ICMP_ECHO_REPLY, IcmpCloseHandle, IcmpCreateFile, IcmpSendEcho,
    };

    use crate::error::{AppError, AppResult};

    const PAYLOAD: [u8; 32] = *b"UberExile latency probe 1/second";
    /// `IP_SUCCESS`.
    const IP_SUCCESS: u32 = 0;

    /// An ICMP handle (iphlpapi, no admin rights needed).
    pub struct Icmp(HANDLE);

    // SAFETY: an ICMP handle has no thread affinity; it is used by one thread at a time.
    unsafe impl Send for Icmp {}

    impl Icmp {
        pub fn open() -> AppResult<Self> {
            // SAFETY: no arguments; the result is checked.
            unsafe { IcmpCreateFile() }
                .map(Self)
                .map_err(|e| AppError::Io(format!("ICMP unavailable: {e}")))
        }

        /// One echo request; round trip in ms, None when lost or failed.
        pub fn echo(&self, ip: Ipv4Addr, timeout_ms: u32) -> Option<u32> {
            const REPLY_SIZE: usize = size_of::<ICMP_ECHO_REPLY>() + PAYLOAD.len() + 8;
            let mut reply = [0u8; REPLY_SIZE];
            // IPAddr is the address in network byte order.
            let dest = u32::from_ne_bytes(ip.octets());
            // SAFETY: payload and reply buffers are valid for the given sizes for the whole call,
            // the handle is open, and the call is synchronous.
            let n = unsafe {
                IcmpSendEcho(
                    self.0,
                    dest,
                    PAYLOAD.as_ptr().cast(),
                    PAYLOAD.len() as u16,
                    None,
                    reply.as_mut_ptr().cast(),
                    REPLY_SIZE as u32,
                    timeout_ms,
                )
            };
            if n == 0 {
                return None;
            }
            // SAFETY: n > 0 means the buffer starts with an ICMP_ECHO_REPLY; read_unaligned because
            // a byte array has no alignment guarantee.
            let r = unsafe { reply.as_ptr().cast::<ICMP_ECHO_REPLY>().read_unaligned() };
            (r.Status == IP_SUCCESS).then_some(r.RoundTripTime)
        }
    }

    impl Drop for Icmp {
        fn drop(&mut self) {
            // SAFETY: the handle came from IcmpCreateFile and is closed once.
            let _ = unsafe { IcmpCloseHandle(self.0) };
        }
    }
}

#[cfg(not(windows))]
mod imp {
    use std::net::Ipv4Addr;

    use crate::error::{AppError, AppResult};

    pub struct Icmp;

    impl Icmp {
        pub fn open() -> AppResult<Self> {
            Err(AppError::Io("ICMP probe is Windows-only".into()))
        }

        pub fn echo(&self, _ip: Ipv4Addr, _timeout_ms: u32) -> Option<u32> {
            None
        }
    }
}

pub use imp::Icmp;
