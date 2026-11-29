use std::f32::consts::TAU;

use crate::types::unpack_rgba;

pub const MAX_PARTICLES: usize = 1024;

pub struct ParticlePool {
    pub x: [f32; MAX_PARTICLES],
    pub y: [f32; MAX_PARTICLES],
    pub vx: [f32; MAX_PARTICLES],
    pub vy: [f32; MAX_PARTICLES],
    pub t: [f32; MAX_PARTICLES],
    pub life: [f32; MAX_PARTICLES],
    pub size: [f32; MAX_PARTICLES],
    pub rgba: [[f32; 4]; MAX_PARTICLES],
    pub count: usize,
    rng: u32,
}

impl Default for ParticlePool {
    fn default() -> Self {
        Self::new()
    }
}

impl ParticlePool {
    pub fn new() -> Self {
        Self {
            x: [0.0; MAX_PARTICLES],
            y: [0.0; MAX_PARTICLES],
            vx: [0.0; MAX_PARTICLES],
            vy: [0.0; MAX_PARTICLES],
            t: [0.0; MAX_PARTICLES],
            life: [0.0; MAX_PARTICLES],
            size: [0.0; MAX_PARTICLES],
            rgba: [[0.0; 4]; MAX_PARTICLES],
            count: 0,
            rng: 0x9e37_79b9,
        }
    }

    #[inline(always)]
    fn next_f32(&mut self) -> f32 {
        let mut x = self.rng;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        self.rng = x;
        (x as f32) * (1.0 / 4294967296.0)
    }

    pub fn clear(&mut self) {
        self.count = 0;
    }

    pub fn burst(&mut self, x: f32, y: f32, color: u32, n: usize, speed: f32) {
        let col = unpack_rgba(color);
        for _ in 0..n {
            if self.count >= MAX_PARTICLES {
                break;
            }
            let a = self.next_f32() * TAU;
            let s = speed * (0.3 + self.next_f32());
            let i = self.count;
            self.x[i] = x;
            self.y[i] = y;
            self.vx[i] = a.cos() * s;
            self.vy[i] = a.sin() * s - 4.0;
            self.life[i] = 0.6 + self.next_f32() * 0.5;
            self.t[i] = 0.0;
            self.size[i] = 0.12 + self.next_f32() * 0.18;
            self.rgba[i] = col;
            self.count += 1;
        }
    }

    pub fn step(&mut self, dt: f32) {
        let mut i = 0;
        while i < self.count {
            self.t[i] += dt;
            if self.t[i] < self.life[i] {
                self.vy[i] += 30.0 * dt;
                self.x[i] += self.vx[i] * dt;
                self.y[i] += self.vy[i] * dt;
                i += 1;
            } else {
                self.count -= 1;
                let last = self.count;
                if i != last {
                    self.x[i] = self.x[last];
                    self.y[i] = self.y[last];
                    self.vx[i] = self.vx[last];
                    self.vy[i] = self.vy[last];
                    self.t[i] = self.t[last];
                    self.life[i] = self.life[last];
                    self.size[i] = self.size[last];
                    self.rgba[i] = self.rgba[last];
                }
            }
        }
    }
}
