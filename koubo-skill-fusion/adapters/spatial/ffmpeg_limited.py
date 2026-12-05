#!/usr/bin/env python3
"""Limit native recorders' FFmpeg decoder, filter and encoder worker counts."""
import os,sys
args=sys.argv[1:]
if not args:raise SystemExit('no FFmpeg arguments')
os.execv('/usr/bin/ffmpeg',['ffmpeg','-threads','2','-filter_threads','2','-filter_complex_threads','2',*args[:-1],'-threads','2',args[-1]])
