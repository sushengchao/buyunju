package com.sugeladi.buyunju.fortune;
import java.util.*;
import com.fasterxml.jackson.databind.ObjectMapper;
public class Export {
 public static void main(String[] args)throws Exception {
  Map<String,Object> export=new LinkedHashMap<>();
  for(ZodiacSign sign:ZodiacSign.values())for(Relationship relation:Relationship.values()){
   Map<String,Object> cases=new LinkedHashMap<>();
   cases.put("base",new ZodiacCompatibility(sign,null,relation));
   for(ZodiacSign other:ZodiacSign.values())cases.put(other.name(),new ZodiacCompatibility(sign,other,relation).comparison);
   export.put(sign.name()+relation.name(),cases);
  }
  new ObjectMapper().writeValue(new java.io.File("tmp/pairs.json"),export);
 }
}
