package cn.qiheng.space;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/** A single cache file. Only the selected camera receives a temporary URI grant. */
public final class CaptureProvider extends ContentProvider {
    static final Uri URI=Uri.parse("content://cn.qiheng.space.capture/room.jpg");
    static File image(Context c){return new File(c.getCacheDir(),"room-capture.jpg");}
    @Override public boolean onCreate(){return true;}
    @Override public String getType(Uri uri){return URI.equals(uri)?"image/jpeg":null;}
    @Override public ParcelFileDescriptor openFile(Uri uri,String mode) throws FileNotFoundException {
        if(!URI.equals(uri))throw new FileNotFoundException();
        int flags=ParcelFileDescriptor.MODE_READ_ONLY;
        if(mode.contains("w")){
            flags=ParcelFileDescriptor.MODE_CREATE|ParcelFileDescriptor.MODE_READ_WRITE;
            if(mode.contains("t")||mode.equals("w"))flags|=ParcelFileDescriptor.MODE_TRUNCATE;
        }
        return ParcelFileDescriptor.open(image(getContext()),flags);
    }
    @Override public Cursor query(Uri uri,String[] columns,String where,String[] args,String sort) {
        if(!URI.equals(uri))return null;
        if(columns==null)columns=new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE};
        MatrixCursor rows=new MatrixCursor(columns);
        MatrixCursor.RowBuilder row=rows.newRow();
        for(String key:columns){
            if(OpenableColumns.SIZE.equals(key))row.add(image(getContext()).length());
            else if(OpenableColumns.DISPLAY_NAME.equals(key))row.add("room.jpg");
            else row.add(null);
        }
        return rows;
    }
    @Override public Uri insert(Uri uri,ContentValues v){throw new UnsupportedOperationException();}
    @Override public int delete(Uri uri,String where,String[] args){return 0;}
    @Override public int update(Uri uri,ContentValues values,String where,String[] args){return 0;}
}
