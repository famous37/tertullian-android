package ua.famous37.tertullian;

import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import org.json.JSONArray;
import org.json.JSONObject;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;
import java.util.regex.Matcher;

final class UpdateChecker {
    static final long DAY = 24L * 60 * 60 * 1000;
    static final String API = "https://api.github.com/repos/famous37/tertullian-android/releases?per_page=100";
    static final String PREFIX = "https://github.com/famous37/tertullian-android/releases/download/";
    static final Pattern VERSION = Pattern.compile("^v?(\\d{1,5})\\.(\\d{1,5})\\.(\\d{1,5})(?:-(alpha|beta|rc)\\.(\\d{1,5}))?$");
    static final Pattern DOWNLOAD = Pattern.compile("^https://github\\.com/famous37/tertullian-android/releases/download/tertullian-v([0-9]+\\.[0-9]+\\.[0-9]+(?:-(?:alpha|beta|rc)\\.[0-9]+)?)/Tertullian-\\1-signed\\.apk$");
    static boolean validDownload(String url) { return url != null && DOWNLOAD.matcher(url).matches(); }
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("release_check", Context.MODE_PRIVATE); }
    static String installed(Context c) {
        try { PackageInfo p = c.getPackageManager().getPackageInfo(c.getPackageName(), 0); return p.versionName; }
        catch (Exception e) { return ""; }
    }
    static long version(String s) {
        if(s==null)return -1;
        Matcher m=VERSION.matcher(s);
        if(!m.matches())return -1;
        long major=Long.parseLong(m.group(1)),minor=Long.parseLong(m.group(2)),patch=Long.parseLong(m.group(3));
        if(major>999||minor>999||patch>999)return -1;
        String stage=m.group(4);
        long rank=stage==null?3:"rc".equals(stage)?2:"beta".equals(stage)?1:0;
        long n=stage==null?0:Long.parseLong(m.group(5));
        return (((major*1000+minor)*1000+patch)*4+rank)*100000+n;
    }
    static JSONObject result(String status,String name,String url,long at){
        JSONObject o=new JSONObject();
        try{o.put("status",status);o.put("version",name);o.put("url",url);o.put("checkedAt",at);}catch(Exception ignored){}
        return o;
    }
    static JSONObject state(Context c){
        try {
            JSONObject o=new JSONObject(prefs(c).getString("result","{}"));
            if(!o.has("status"))return result("idle","","",0);
            if("available".equals(o.optString("status")) && version(o.optString("version"))<=version(installed(c)))
                return result("current","","",o.optLong("checkedAt"));
            return o;
        } catch(Exception e){return result("idle","","",0);}
    }
    static synchronized void check(Context c,boolean manual){
        SharedPreferences p=prefs(c);
        long now=System.currentTimeMillis(),last=p.getLong("attempt",0),delta=now-last;
        if(delta>=0&&last>0&&delta<(manual?5000:DAY))return;
        p.edit().putLong("attempt",now).apply();
        HttpsURLConnection conn=null;
        JSONObject out;
        try{
            long local=version(installed(c));if(local<0)throw new IllegalStateException("Unknown version");
            conn=(HttpsURLConnection)new URL(API).openConnection();
            conn.setConnectTimeout(10000);conn.setReadTimeout(15000);conn.setInstanceFollowRedirects(false);
            conn.setRequestProperty("Accept","application/vnd.github+json");
            conn.setRequestProperty("User-Agent","Tertullian-Android");
            if(conn.getResponseCode()!=200)throw new IllegalStateException("Release API unavailable");
            ByteArrayOutputStream data=new ByteArrayOutputStream();
            try(InputStream in=conn.getInputStream()){
                byte[] bytes=new byte[8192];int n;
                while((n=in.read(bytes))!=-1){if(data.size()+n>2_000_000)throw new IllegalStateException("Response too large");data.write(bytes,0,n);}
            }
            JSONArray releases=new JSONArray(new String(data.toByteArray(),StandardCharsets.UTF_8));
            long best=local;String tag="",url="";
            for(int i=0;i<releases.length();i++){
                JSONObject release=releases.getJSONObject(i);
                if(release.optBoolean("draft"))continue;
                String candidate=release.optString("tag_name");
                if(!candidate.startsWith("tertullian-v"))continue;
                long rank=version(candidate.substring("tertullian-".length()));if(rank<=best)continue;
                String name=candidate.substring("tertullian-v".length()),expected=PREFIX+candidate+"/Tertullian-"+name+"-signed.apk";
                JSONArray assets=release.optJSONArray("assets");if(assets==null)continue;
                for(int k=0;k<assets.length();k++){
                    JSONObject asset=assets.getJSONObject(k);
                    if(expected.equals(asset.optString("browser_download_url"))&&validDownload(expected)&&asset.optLong("size")>0){
                        best=rank;tag=name;url=expected;break;
                    }
                }
            }
            out=result(url.isEmpty()?"current":"available",tag,url,System.currentTimeMillis());
        }catch(Exception e){
            JSONObject old=state(c);
            out="available".equals(old.optString("status"))?old:result("error","","",System.currentTimeMillis());
        }finally{if(conn!=null)conn.disconnect();}
        p.edit().putString("result",out.toString()).apply();
    }
    // Play builds intentionally omit RECEIVE_BOOT_COMPLETED and never schedule this job.
    // Lint cannot infer the distribution and runtime permission guard below.
    @android.annotation.SuppressLint("MissingPermission")
    static void schedule(Context c){
        if (BuildConfig.PLAY_DISTRIBUTION || c.checkSelfPermission(android.Manifest.permission.RECEIVE_BOOT_COMPLETED) != android.content.pm.PackageManager.PERMISSION_GRANTED) return;
        try{
            JobScheduler scheduler=(JobScheduler)c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
            if(scheduler!=null&&scheduler.getPendingJob(7310)==null)
                scheduler.schedule(new JobInfo.Builder(7310,new ComponentName(c,UpdateJobService.class))
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(DAY).setPersisted(true).build());
        }catch(RuntimeException ignored){}
    }
}
