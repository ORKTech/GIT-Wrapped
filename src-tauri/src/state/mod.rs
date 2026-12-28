use crate::database::Database;
use std::collections::HashMap;
use std::sync::atomic::AtomicBool;
use std::sync::{Arc, Mutex};

pub struct AppState {
    pub db: Arc<Database>,
    pub cancel_flags: Mutex<HashMap<String, Arc<AtomicBool>>>,
}

impl AppState {
    pub fn new(db: Arc<Database>) -> Self {
        Self {
            db,
            cancel_flags: Mutex::new(HashMap::new()),
        }
    }

    pub fn register_job(&self, job_id: &str) -> Arc<AtomicBool> {
        let flag = Arc::new(AtomicBool::new(false));
        self.cancel_flags
            .lock()
            .unwrap()
            .insert(job_id.to_string(), flag.clone());
        flag
    }

    pub fn cancel_job(&self, job_id: &str) -> bool {
        if let Some(flag) = self.cancel_flags.lock().unwrap().get(job_id) {
            flag.store(true, std::sync::atomic::Ordering::Relaxed);
            true
        } else {
            false
        }
    }

    pub fn finish_job(&self, job_id: &str) {
        self.cancel_flags.lock().unwrap().remove(job_id);
    }
}
