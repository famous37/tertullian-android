package ua.famous37.tertullian;

import android.app.job.JobService;
import android.app.job.JobParameters;

public final class UpdateJobService extends JobService {
    private volatile JobParameters active;
    @Override public boolean onStartJob(JobParameters params){
        active=params;
        new Thread(()->{
            UpdateChecker.check(getApplicationContext(),false);
            new android.os.Handler(getMainLooper()).post(()->{
                if(active==params){active=null;jobFinished(params,false);}
            });
        },"daily-release-check").start();
        return true;
    }
    @Override public boolean onStopJob(JobParameters params){
        if(active==params)active=null;
        return false;
    }
}
