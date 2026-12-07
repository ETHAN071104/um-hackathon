package repository;

import exception.DuplicateRecordException;
import exception.InvalidInputException;
import exception.RecordNotFoundException;
import exception.RepositoryFullException;
import model.Student;

import java.util.Arrays;

public final class StudentRepository {
    private final Student[] students;
    private int count;

    public StudentRepository(int capacity) throws InvalidInputException {
        if (capacity < 1) {
            throw new InvalidInputException("Student repository capacity must be positive.");
        }
        students = new Student[capacity];
    }

    public synchronized void add(Student student)
            throws InvalidInputException, DuplicateRecordException, RepositoryFullException {
        if (student == null) {
            throw new InvalidInputException("A student is required.");
        }
        if (indexById(student.getStudentId()) >= 0 || indexByMatricNumber(student.getMatricNumber()) >= 0) {
            throw new DuplicateRecordException("A student with that ID or matric number already exists.");
        }
        if (count == students.length) {
            throw new RepositoryFullException("The student repository is full.");
        }
        students[count] = student;
        count++;
    }

    public synchronized Student findById(String studentId) throws RecordNotFoundException {
        int index = indexById(studentId);
        if (index < 0) {
            throw new RecordNotFoundException("No student found with that ID.");
        }
        return students[index];
    }

    public synchronized Student findByMatricNumber(String matricNumber) throws RecordNotFoundException {
        int index = indexByMatricNumber(matricNumber);
        if (index < 0) {
            throw new RecordNotFoundException("No student found with that matric number.");
        }
        return students[index];
    }

    public synchronized Student[] getAll() {
        return Arrays.copyOf(students, count);
    }

    public synchronized int getCount() {
        return count;
    }

    private StudentRepository(Student[] students, int count) {
        this.students = students;
        this.count = count;
    }

    public synchronized StudentRepository copy() {
        return new StudentRepository(students.clone(), count);
    }

    public synchronized void replaceDetails(Student student) throws RecordNotFoundException, InvalidInputException {
        int index = indexById(student.getStudentId());
        if (index < 0) {
            throw new RecordNotFoundException("No student found with that ID.");
        }
        if (!students[index].getMatricNumber().equals(student.getMatricNumber())) {
            throw new InvalidInputException("The matric number cannot be changed.");
        }
        students[index] = student;
    }

    private int indexById(String studentId) {
        for (int index = 0; index < count; index++) {
            if (students[index].getStudentId().equals(studentId)) return index;
        }
        return -1;
    }

    private int indexByMatricNumber(String matricNumber) {
        for (int index = 0; index < count; index++) {
            if (students[index].getMatricNumber().equalsIgnoreCase(matricNumber)) return index;
        }
        return -1;
    }
}
